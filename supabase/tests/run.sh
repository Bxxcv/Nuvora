#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
IMAGE="${POSTGRES_IMAGE:-postgres:16-alpine}"

if ! command -v docker >/dev/null 2>&1; then
  echo "BELUM_DIVERIFIKASI: docker tidak tersedia"
  exit 2
fi

CID="$(docker run -d --rm -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=nuvora_test "$IMAGE")"
cleanup() { docker rm -f "$CID" >/dev/null 2>&1 || true; }
trap cleanup EXIT

for _ in $(seq 1 40); do
  if docker exec "$CID" pg_isready -U postgres -d nuvora_test >/dev/null 2>&1; then
    break
  fi
  sleep 1
done
docker exec "$CID" pg_isready -U postgres -d nuvora_test >/dev/null

docker exec -i "$CID" psql -U postgres -d nuvora_test -v ON_ERROR_STOP=1 <<'SQL'
create role anon nologin;
create role authenticated nologin;
create schema auth;
grant usage on schema auth to public;
create table auth.users (id uuid primary key, email text);
create or replace function auth.uid() returns uuid
language sql stable
as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
SQL

docker exec -i "$CID" psql -U postgres -d nuvora_test -v ON_ERROR_STOP=1 \
  < "$ROOT/supabase/migrations/20261217000001_mvp_pwa.sql"

docker exec -i "$CID" psql -U postgres -d nuvora_test -v ON_ERROR_STOP=1 \
  < "$ROOT/supabase/tests/mvp_pwa.test.sql"
