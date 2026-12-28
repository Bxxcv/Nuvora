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
create role service_role nologin;
create schema auth;
grant usage on schema auth to public;
create table auth.users (
  id uuid primary key,
  email text,
  phone text,
  last_sign_in_at timestamptz,
  raw_user_meta_data jsonb not null default '{}'::jsonb
);
create table auth.mfa_factors (
  user_id uuid references auth.users(id) on delete cascade,
  factor_type text not null,
  status text not null
);
create or replace function auth.uid() returns uuid
language sql stable
as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create or replace function auth.jwt() returns jsonb
language sql stable
as $$ select '{}'::jsonb $$;
create schema storage;
create table storage.buckets (
  id text primary key,
  name text not null,
  public boolean not null default false,
  file_size_limit bigint not null default 0,
  allowed_mime_types text[]
);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid, created_at timestamptz default now());
alter table storage.objects enable row level security;
grant usage on schema storage to authenticated;
grant select on storage.buckets to authenticated;
grant select, insert, update, delete on storage.objects to authenticated;
SQL

for migration in "$ROOT"/supabase/migrations/*.sql; do
  docker exec -i "$CID" psql -U postgres -d nuvora_test -v ON_ERROR_STOP=1 < "$migration"
done

docker exec "$CID" psql -U postgres -d postgres -v ON_ERROR_STOP=1 \
  -c "UPDATE pg_database SET datistemplate = true WHERE datname = 'nuvora_test'"

status=0
for test in "$ROOT"/supabase/tests/*.test.sql; do
  db="test_$(basename "$test" .test.sql)"
  echo "=== RUN $test"
  docker exec "$CID" psql -U postgres -d postgres -v ON_ERROR_STOP=1 \
    -c "CREATE DATABASE $db TEMPLATE nuvora_test"
  if ! docker exec -i "$CID" psql -U postgres -d "$db" -v ON_ERROR_STOP=1 < "$test"; then
    echo "FAIL: $test"
    status=1
  fi
  docker exec "$CID" psql -U postgres -d postgres -v ON_ERROR_STOP=1 \
    -c "DROP DATABASE $db"
done

exit "$status"
