#!/usr/bin/env bash
# Turns on the bot check (Cloudflare Turnstile) for signing up, logging in, emailed codes and password resets.
# The site shows it first. Then the sign-in service (sb-ocelot's auth) asks for it, so bots that skip our forms are
# stopped too. You then log in to try it, and without a yes it turns itself off, so wrong keys can't lock people out.
# Make the keys in Cloudflare: Turnstile, Add widget, hostname joinocelot.com, Managed. Then, on the server:
#   docker run --rm --entrypoint cat ghcr.io/dev-perceptric/ocelot-web:latest bot-check.sh > ocelot-bot-check.sh && sudo bash ocelot-bot-check.sh
#   sudo bash ocelot-bot-check.sh off     turns it off
set -euo pipefail

main() {
  umask 077
  site=${SITE:-https://joinocelot.com}
  verify=${VERIFY_URL:-https://challenges.cloudflare.com/turnstile/v0/siteverify}
  # By project, because ocelot-jobs and ocelot-api run the same image as ocelot-web.
  web=$(service ocelot-web web)
  auth=$(service sb-ocelot auth)
  [ -n "$web" ] && [ -n "$auth" ] || stop "Ocelot isn't all running here (its app and sb-ocelot's auth)."
  webenv=$(folder "$web")/.env
  stack=$(files "$auth")
  override="${stack%.*}.override.${stack##*.}"
  for file in "$webenv" "$stack"; do
    [ -f "$file" ] && [ -w "$file" ] || stop "this user can't write $file. Run this with sudo."
  done
  [ ! -f "$override" ] || grep -q 'Made by Ocelot' "$override" || stop "$override is there already and isn't ours."

  if [ "${1:-}" = off ]; then
    off
    say "The bot check is off."
    return
  fi

  exec 7< "${CHECK_ANSWERS:-/dev/tty}"
  docker exec "$web" test -f bot-check.sh || stop "the app is too old for this. Deploy it, then run this again."
  docker exec "$auth" wget -q -O /dev/null "${SCRIPT_URL:-https://challenges.cloudflare.com/turnstile/v0/api.js}" || stop "the sign-in service can't reach Cloudflare from its container."
  key=$(ask "Site key")
  secret=$(ask "Secret key (it won't show as you paste it)" hidden)
  [ "$key" != "$secret" ] || stop "those are the same key. The secret key is the second one."

  # Cloudflare turns down the made-up answer either way, and says so when it's the secret that's wrong.
  answer=$(printf 'secret=%s&response=none' "$secret" | curl -sS -m 20 -d @- "$verify") || stop "Cloudflare didn't answer. Run this again."
  ! grep -q 'input-secret' <<< "$answer" || stop "Cloudflare doesn't know that secret key. Copy it again."
  grep -q '"error-codes"\|"success"' <<< "$answer" || stop "Cloudflare gave an odd answer. Run this again."

  say "Showing the check on the site"
  save "$webenv" TURNSTILE_SITE_KEY "$key"
  up "$web"
  shown=
  for _ in $(seq 30); do
    page=$(curl -s -m 10 "$site/login" || true)
    if grep -qF "$key" <<< "$page"; then shown=yes; break; fi
    sleep "${EVERY:-3}"
  done
  [ -n "$shown" ] || { off; stop "$site/login doesn't show the check, so it's off again."; }

  say "Having the sign-in service ask for it"
  # From here on, anything that goes wrong (Ctrl+C too) turns it off again.
  trap 'trap - EXIT; off; printf "\nThe bot check is off again.\n" >&2' EXIT
  settings "$secret"
  up "$auth" "$override"
  url=$(setting "$webenv" NEXT_PUBLIC_SUPABASE_URL)
  public=$(setting "$webenv" NEXT_PUBLIC_SUPABASE_ANON_KEY)
  asks=
  for _ in $(seq 20); do
    # A login with no answer to the check has to be turned down for that reason.
    answer=$(curl -s -m 10 -H "apikey: $public" -H 'Content-Type: application/json' -d '{"email":"nobody@joinocelot.com","password":"not-a-password"}' "${url%/}/auth/v1/token?grant_type=password" || true)
    if grep -q captcha_failed <<< "$answer"; then asks=yes; break; fi
    sleep "${EVERY:-3}"
  done
  [ -n "$asks" ] || stop "the sign-in service doesn't ask for the check."

  say "Now try it: open $site/login in a private window and log in."
  printf 'Did it work? Type yes within 10 minutes. Anything else turns the check off: '
  read -r -t "${LIMIT:-600}" answer <&7 || answer=
  case "$answer" in [Yy] | [Yy][Ee][Ss]) ;; *) stop "it wasn't confirmed. Check that both keys are from the same widget and that its hostname is right." ;; esac
  trap - EXIT
  say "The bot check is on."
}

# The sign-in service stops asking first, so nobody is turned down in between.
off() {
  if [ -f "$override" ] && grep -q GOTRUE_SECURITY_CAPTCHA "$override"; then
    settings ""
    up "$auth" "$override"
  fi
  if [ -n "$(setting "$webenv" TURNSTILE_SITE_KEY)" ]; then
    save "$webenv" TURNSTILE_SITE_KEY ""
    up "$web"
  fi
}

# Writes the check's settings in the stack's override file, and leaves the ones for emails (deploy/emails.sh) as they are.
settings() {
  local rest
  if [ -f "$override" ]; then rest=$(grep -v GOTRUE_SECURITY_CAPTCHA "$override")
  else rest=$(printf '# Made by Ocelot.\nservices:\n  auth:\n    environment:\n      GOTRUE_JWT_AUD: authenticated'); fi
  {
    printf '%s\n' "$rest"
    [ -z "$1" ] || printf '      GOTRUE_SECURITY_CAPTCHA_ENABLED: "true"\n      GOTRUE_SECURITY_CAPTCHA_PROVIDER: turnstile\n      GOTRUE_SECURITY_CAPTCHA_SECRET: "%s"\n' "$1"
  } > "$override"
  chown --reference="$stack" "$override"
}

service() { docker ps -aq --filter "label=com.docker.compose.project=$1" --filter "label=com.docker.compose.service=$2" | head -n 1; }
label() { docker inspect -f "{{index .Config.Labels \"com.docker.compose.$2\"}}" "$1"; }
folder() { label "$1" project.working_dir; }
# The first compose file a container was started from.
files() { label "$1" project.config_files | cut -d, -f1; }
# Starts one service again with its settings as they are now, and nothing else in its project.
up() {
  local dir project service list args=()
  # Looked up again each time: a restart gives the container a new id.
  case "$1" in "$web") set -- "$(service ocelot-web web)" "${2:-}"; web=$1 ;; "$auth") set -- "$(service sb-ocelot auth)" "${2:-}"; auth=$1 ;; esac
  dir=$(folder "$1"); project=$(label "$1" project); service=$(label "$1" service)
  IFS=, read -r -a list <<< "$(label "$1" project.config_files)"
  for file in "${list[@]}"; do [ "$file" = "${2:-}" ] || args+=(-f "$file"); done
  [ -z "${2:-}" ] || args+=(-f "$2")
  (cd "$dir" && docker compose -p "$project" "${args[@]}" up -d --no-deps "$service" 7<&-) || stop "$service in $dir didn't restart. The lines above say why."
}
setting() { sed -n "s/^$2=//p" "$1" | tail -n 1 | sed "s/^[\"']\(.*\)[\"']\$/\1/"; }
# Written over the same file, so its owner and permissions stay.
save() {
  local rest
  rest=$(grep -v "^$2=" "$1" || true)
  printf '%s\n%s=%s\n' "$rest" "$2" "$3" > "$1"
}
ask() {
  local answer hide=()
  [ -z "${2:-}" ] || hide=(-s)
  while :; do
    printf '%s: ' "$1" >&2
    read -r "${hide[@]}" answer <&7 || stop "an answer is needed."
    [ -z "${2:-}" ] || echo >&2
    answer=$(tr -d '[:space:]' <<< "$answer")
    [[ "$answer" =~ ^[A-Za-z0-9_-]{20,}$ ]] && { echo "$answer"; return; }
    echo "That doesn't look like a Turnstile key." >&2
  done
}
say() { printf '\n%s\n' "$*"; }
stop() { printf '\nStopped: %s\n' "$*" >&2; exit 1; }
main "$@"
