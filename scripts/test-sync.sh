#!/usr/bin/env bash
# Job board sync tests on a real database: builds a throwaway one from every migration, puts PostgREST in front of it
# (as Supabase does) and runs the real sync code against stand-in boards. Needs a local Postgres you can reach as a
# superuser, and Docker.
#   DATABASE_URL=postgres://postgres:postgres@localhost/postgres npm run test:sync
set -euo pipefail
cd "$(dirname "$0")/.."
ADMIN="${DATABASE_URL:-postgres://postgres:postgres@localhost/postgres}"
DB="ocelot_sync_$$"
NAME="ocelot-sync-$$"
psql "$ADMIN" -qX -v ON_ERROR_STOP=1 -c "create database $DB" >/dev/null
trap 'docker rm -f "$NAME" >/dev/null 2>&1 || true; psql "$ADMIN" -qX -c "drop database if exists $DB with (force)" >/dev/null' EXIT
URL="${ADMIN%/*}/$DB"
psql "$URL" -qX -v ON_ERROR_STOP=1 -f tests/db/supabase_stub.sql >/dev/null
for f in supabase/migrations/*.sql; do
  psql "$URL" -qX -v ON_ERROR_STOP=1 -f "$f" >/dev/null || { echo "FAILED: $f"; exit 1; }
done
# Every request runs as the service role, with Supabase's limit of 1,000 rows an answer.
docker run -d --rm --name "$NAME" --network host -e PGRST_DB_URI="$URL" -e PGRST_DB_SCHEMAS=public \
  -e PGRST_DB_ANON_ROLE=service_role -e PGRST_DB_MAX_ROWS=1000 -e PGRST_SERVER_PORT=3917 \
  "${POSTGREST_IMAGE:-public.ecr.aws/supabase/postgrest:v12.2.3}" >/dev/null
for _ in $(seq 50); do curl -fs -o /dev/null "http://127.0.0.1:3917/app_settings" && break; sleep 0.2; done
TEST_DB="$URL" TEST_REST="http://127.0.0.1:3917" node --import ./tests/sync/hooks.mjs --test tests/sync/*.test.ts
