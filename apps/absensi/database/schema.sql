-- PostgreSQL. Run on a private database with a pooled DATABASE_URL.
CREATE TABLE IF NOT EXISTS nuv_events(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,employee uuid NOT NULL,work_day date NOT NULL,kind text NOT NULL CHECK(kind IN ('in','out')),occurred_at timestamptz NOT NULL,latitude double precision NOT NULL,longitude double precision NOT NULL,simulated boolean NOT NULL,UNIQUE(employee,work_day,kind));
CREATE TABLE IF NOT EXISTS nuv_photos(event_id bigint PRIMARY KEY REFERENCES nuv_events(id) ON DELETE CASCADE,image bytea NOT NULL CHECK(octet_length(image)<=225000),expires_at timestamptz NOT NULL);
CREATE INDEX IF NOT EXISTS nuv_photo_expiry ON nuv_photos(expires_at);
-- Private, date-bounded keyset reads for the future authorized admin service.
-- Event lists must not join photo payloads; load photos only in an audited detail request.
CREATE INDEX IF NOT EXISTS nuv_events_day_cursor ON nuv_events(work_day DESC,id DESC);
CREATE TABLE IF NOT EXISTS nuv_rate(employee uuid PRIMARY KEY,window_start timestamptz NOT NULL,n integer NOT NULL);
CREATE INDEX IF NOT EXISTS nuv_rate_expiry ON nuv_rate(window_start);
-- Keep this function on the database; pg_cron runs even with no open clients.
CREATE OR REPLACE FUNCTION nuv_expire_photos() RETURNS integer LANGUAGE plpgsql AS $$
DECLARE removed integer; BEGIN
 DELETE FROM nuv_photos WHERE event_id IN (SELECT event_id FROM nuv_photos WHERE expires_at<=now() ORDER BY expires_at LIMIT 2000 FOR UPDATE SKIP LOCKED);
 GET DIAGNOSTICS removed=ROW_COUNT;
 DELETE FROM nuv_rate WHERE employee IN (SELECT employee FROM nuv_rate WHERE window_start<now()-interval '1 day' LIMIT 2000 FOR UPDATE SKIP LOCKED);
 RETURN removed; END $$;
CREATE EXTENSION IF NOT EXISTS pg_cron;
SELECT cron.schedule('nuvora-expire-photos','* * * * *','SELECT nuv_expire_photos()');
