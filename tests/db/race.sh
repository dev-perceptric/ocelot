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

# Buying credits: Stripe can send two events for one payment at once, and a refund can start while a search is running.
OWNER=00000000-0000-0000-0000-000000000072
sql "update app_settings set data_sales = true" >/dev/null
order() { local o; o=$(sql "select start_data_order('$OWNER', 2000, 1900, data_terms_version())"); sql "update data_orders set stripe_session_id = 'cs_$1' where id = '$o'" >/dev/null; echo "$o"; }
paid() { echo "select record_data_payment('evt_$2', 'checkout.session.completed', '$1', 'cs_$3', 1900, 'usd', 'pi_$3')"; }
O=$(order r1)
check "two payment events at the same moment give credits once" "$(overlap "$(paid "$O" r1a r1)" "$(paid "$O" r1b r1)")" "already paid"
check "so there's one pack" "$(sql "select left_now from api_balance('$ACCOUNT')")" "2060"
check "a refund that starts first leaves nothing to spend" "$(overlap "select begin_data_refund('$O')" "$(take 191 290)")" "f|0|60"
O=$(order r2); sql "$(paid "$O" r2 r2)" >/dev/null
sql "delete from data_credits where account_id = '$ACCOUNT' and kind = 'free'; insert into data_credits (account_id, kind, month, amount, used, expires_at) values ('$ACCOUNT', 'free', date_trunc('month', now() at time zone 'utc')::date, 250, 250, now() + interval '30 days')" >/dev/null
check "a search that starts first keeps its credits, and only the rest go back" "$(overlap "$(take 191 290)" "select begin_data_refund('$O')")" "(pi_r2,1805,1900)"
check "so nothing is left of that pack" "$(sql "select amount || ' ' || used from data_credits where order_id = '$O'")" "100 100"

# Jobs and companies spend the same credits.
sql "update data_credits set used = 0 where account_id = '$ACCOUNT' and kind = 'free'; update data_credits set used = amount where account_id = '$ACCOUNT' and kind <> 'free'; delete from data_taken where account_id = '$ACCOUNT'" >/dev/null
check "a job search and a company search can't spend the same credits" "$(overlap "$(take 1 249)" "select ok, charged, left_now from api_take_companies('$ACCOUNT', array['00000000-0000-0000-0000-0000000005a1']::uuid[])")" "f|0|1"
echo "Race tests passed."
