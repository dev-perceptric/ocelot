#!/usr/bin/env bash
# Adds the jobs API (api.joinocelot.com) to the OVH server, next to what deploy/install.sh set up. Run as root:
#
#   bash <(curl -fsSL https://raw.githubusercontent.com/dev-perceptric/ocelot/main/deploy/add-api.sh)
#
# It touches only /docker/ocelot-api, and it's safe to run again. To undo it:
#   cd /docker/ocelot-api && docker compose down
set -euo pipefail
D=${D:-/docker}
RAW=${RAW:-https://raw.githubusercontent.com/dev-perceptric/ocelot/main}
A=$D/ocelot-api
W=$D/ocelot-web/.env
say() { printf '\n\033[1m%s\033[0m\n' "$*"; }
die() { printf '\n\033[31m%s\033[0m\n' "$*" >&2; exit 1; }

[ "$(id -u)" = 0 ] || die "Run this as root (sudo -i first)."
[ -s "$W" ] || die "Can't find $W, which has the settings the API shares with the website."

say "1. Files"
mkdir -p "$A"
curl -fsSL "$RAW/deploy/ocelot-api/docker-compose.yml" -o "$A/docker-compose.yml.new"
mv "$A/docker-compose.yml.new" "$A/docker-compose.yml"
# Only what the API needs: no payment or email keys.
(umask 077; grep -E '^(NEXT_PUBLIC_SUPABASE_URL|NEXT_PUBLIC_SUPABASE_ANON_KEY|SUPABASE_SERVICE_ROLE_KEY)=.' "$W" > "$A/.env.new")
[ "$(wc -l < "$A/.env.new")" = 3 ] || { rm -f "$A/.env.new"; die "$W is missing one of the three database settings."; }
mv "$A/.env.new" "$A/.env"
echo "Ready in $A"

say "2. Start"
cd "$A"
docker compose pull -q
docker compose up -d
for i in $(seq 1 30); do
  code=$(docker compose exec -T api node -e "fetch('http://127.0.0.1:3000/v1/credits').then(async r=>console.log(r.status,(await r.json()).error.code)).catch(()=>console.log('waiting'))" 2>/dev/null || true)
  [ "$code" = "401 no_key" ] && break
  [ "$i" = 30 ] && { docker compose logs --tail 30; die "The API didn't start (last answer: ${code:-none}). The logs are above. Nothing else on the server changed."; }
  sleep 2
done
echo "The API is running and asks for a key."

say "3. Automatic updates"
# autodeploy (ops/ovh-autodeploy.sh in the blazed-kitty repo) looks through /docker itself, and updates every folder whose
# compose file uses one of our ghcr.io images. So there's no list to add the API to.
if docker ps --format '{{.Names}}' | grep -qx autodeploy; then
  echo "autodeploy is running, and it finds $A by itself."
else
  echo "autodeploy isn't running, so the API won't get updates. deploy/README.md says how to start it."
fi

say "4. From the internet"
for i in $(seq 1 24); do
  code=$(curl -s -m 10 -o /dev/null -w '%{http_code}' https://api.joinocelot.com/v1/credits || true)
  [ "$code" = 401 ] && { echo "https://api.joinocelot.com/v1 answers. All done."; exit 0; }
  sleep 5
done
echo "The API runs, but https://api.joinocelot.com doesn't answer yet (last: $code). The certificate can take a few minutes."
echo "Check again with: curl -i https://api.joinocelot.com/v1/credits   (401 no_key means it works)"
