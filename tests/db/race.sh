#!/usr/bin/env bash
# Two calls at the same moment on one data account (run by scripts/test-db.sh, after boundaries.sql). The first is held
# open while the second arrives, so they always overlap. Without the account's lock, both would see the same credits.
set -euo pipefail
URL="$1"
sql() { psql "$URL" -qtAX -v ON_ERROR_STOP=1 -c "$1"; }
check() { if [ "$2" = "$3" ]; then return; fi; echo "FAILED: $1 (wanted '$3', got '$2')"; exit 1; }
# Runs $1 and keeps its transaction open for a moment, runs $2 meanwhile, and prints what $2 answered.
overlap() {
  sql "begin; $1; select pg_sleep(1.5); commit" >/dev/null &
  for _ in $(seq 100); do
    [ "$(sql "select count(*) from pg_stat_activity where datname = current_database() and query like 'begin;%pg_sleep%' and wait_event = 'PgSleep'")" = 1 ] && break
    sleep 0.05
  done
  sql "$2" 2>&1 || true
  wait
}
ACCOUNT=$(sql "select id from data_accounts where name = 'Eli Data'")
jobs() { echo "(select array_agg(id) from jobs where slug ~ '^data-[0-9]+\$' and substring(slug from 6)::int between $1 and $2)"; }
take() { echo "select ok, charged, left_now from api_take('$ACCOUNT', $(jobs "$1" "$2"))"; }

check "the same jobs at the same moment are charged once" "$(overlap "$(take 1 40)" "$(take 1 40)")" "t|0|210"
check "two calls can't spend the same credits" "$(overlap "$(take 41 190)" "$(take 191 290)")" "f|0|60"
check "every credit used is a job sent" "$(sql "select (select sum(used) from data_credits where account_id = '$ACCOUNT') || ' ' || (select count(*) from data_taken where account_id = '$ACCOUNT')")" "190 190"

# Eli has one key. Three more, then two at once for the last place.
AS_ELI="set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000072'; set role authenticated"
sql "$AS_ELI; select create_data_key('k' || g) from generate_series(2, 4) g" >/dev/null
overlap "$AS_ELI; select create_data_key('fifth')" "$AS_ELI; select create_data_key('sixth')" >/dev/null
check "five keys at most, also at the same moment" "$(sql "select count(*) from data_keys where account_id = '$ACCOUNT' and revoked_at is null")" "5"
echo "Race tests passed."
