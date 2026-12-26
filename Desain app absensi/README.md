# Nuvora · Ruang Karyawan
Expo / TypeScript employee workspace. No administrator dashboard. Demo identity: Arya Pratama, NV–0012. The provided cat-and-fish logo is cropped from the original, with a companion original vector illustration.

## Run & export
Install dependencies from the lockfile. Start with `npm start`. Production: `npm run build` (performs `npx expo export --platform all`, then prepares versioned offline assets). The web export goes to `dist`. Camera and browser GPS require HTTPS or localhost and user permission. Native builds use the permissions in app.json. All attendance dates use Asia/Jakarta (WIB).

## Structure
- `screens`: employee home, history, weekly schedule, and attendance workflow.
- `components`: responsive UI, vector illustrations and platform-specific photo capture.
- `lib/model.ts`: domain, time zone and explicitly labelled sample history.
- `lib/store.web.ts`: transactional IndexedDB; `lib/store.ts`: native SQLite WAL. Event metadata and compressed photo records are separate. Duplicate day/direction is disallowed atomically.
- `api/attendance.js`: optional Vercel/PostgreSQL backup for the web demo. It never reports remote success without a committed transaction. Isolated, HttpOnly signed session cookies. This is a demo session, NOT production employee authentication.
- `lib/sync.ts`: local-first sequential uploads, idempotent keys, bounded batches, jittered retry/backoff. Native demo is local-only.

## Retention and offline use
Photos are resized to at most 640px, capped at about 220 KiB, stored only for 90 days. Every read checks expiry. Local expired records are purged on launch, foregrounding and every minute while running. No browser can delete local data while fully closed; cleanup resumes at next open. IndexedDB and SQLite are real local databases, not a shared employee server. Service worker caches the application shell, not photos or API traffic. Attendance metadata stays available with a User icon when the photo is gone. Offline captures retain their original capture timestamp.

## Optional shared database
1. Provision PostgreSQL with pg_cron and run `database/schema.sql` as the database owner. Use a transaction-pooling connection endpoint (e.g. PgBouncer). Keep database credentials server-only.
2. Configure `DATABASE_URL` and a long random `SESSION_SECRET` on Vercel. Without both, the app runs honestly in local demo mode.
3. Web attendance backs up after local commit, on reconnect, and on periodic retries. The server checks coordinates, timestamps, JPEG and size limits. Data reads in this demo remain local; cross-device recovery and employee SSO are not implemented.
4. Server expiry is independent of clients: indexed deletion in batches of 2,000 per minute, with SKIP LOCKED. Monitor cleanup backlog and autovacuum, align backup retention to policy. Event metadata is compact and indexed by employee/date/direction; agree a metadata retention period with the organization before production.

## Concurrent load
The design avoids storing image payloads in event queries and avoids a globally shared counter. Unique keys eliminate duplicate submissions, local commits decouple camera UX from server load, pooled connections and per-employee rate limits bound pressure. The server returns 429/503 under load; clients retry with jitter. No claim of a verified 1,000-user production SLA: run an authenticated load test with the actual pooler/database, verify p95 latency, duplicate rate, queue drain time, disk budget and expiry throughput. Before production replace demo sessions with your identity provider, add tenant authorization, edge flood protection, observability, and server-side verification of offline events.
