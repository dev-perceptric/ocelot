# Running Ocelot on the OVH server

Ocelot runs on the shared OVH SYS-1 (`149.56.19.140`, Beauharnois, Canada: 6 cores, 32 GB) the same way as PulseARR, Arrowsterr and the other apps. It
changes a production server that runs the other apps, so read each step before running it. Every secret goes into a
`.env` file on the server (chmod 600), never into the repo, chat or a ticket.

Each folder here is one Docker Compose project in `/docker` on the server:

| Folder | What it is | Memory limit |
|---|---|---|
| `sb-ocelot/` | Ocelot's Supabase: Postgres 17, GoTrue, PostgREST, Storage, Envoy gateway (shared files in `/opt/sb/files`) | 2 GB + 128 + 256 + 256 + 128 MB |
| `sb-public-ocelot/` | `db.joinocelot.com` through Traefik to the gateway | 64 MB |
| `ocelot-migrate/` | Applies new `supabase/migrations/NNN_*.sql` from `main` every 2 minutes, recorded in `ops.schema_migrations` | 128 MB |
| `ocelot-web/` | `joinocelot.com` (and `www`), image `ghcr.io/dev-perceptric/ocelot-web`. Only serves visitors (`CRON_DISABLED=1`), with twice the default CPU weight | 768 MB |
| `ocelot-jobs/` | The same image with no public address: runs the hourly alerts, and job board sync, discovery and logos all the time, so that work never slows the site. At most two CPU cores | 1 GB |
| `ocelot-worker/` | The background worker, image `ghcr.io/dev-perceptric/ocelot-worker`. Calls `ocelot-jobs` every minute over the `ocelot-jobs` network | 256 MB |
| `ocelot-backup/` | Nightly `pg_dump` at 03:15 UTC into `/opt/backups/ocelot`, 7 days; copies to Backblaze B2 when set | 128 MB |
| `ocelot-move/` | The one-time data move from Supabase Cloud | runs once |
| `uptime/gatus-endpoint.yaml` | The health checks for the `uptime` project's Gatus | |

Real use is about 1.5 – 2 GB (the database grows with the job count: about 0.5 – 1 GB at 25,000 jobs). `migrate.sh` and `backup.sh` are embedded in their compose files as base64, because
Hostinger's Docker manager couldn't place files next to a project (kept since the move to OVH): after editing one, run `build.sh` in its folder.

## 1. DNS (Namecheap, joinocelot.com, Advanced DNS)

- `A` `@` → `149.56.19.140`
- `A` `db` → `149.56.19.140`
- `CNAME` `www` → `joinocelot.com.`
- No `AAAA` record (the old one pointed at Fly). Keep `_dmarc`, the Purelymail records and the ones Claritia asked for (`bounce` and
  three `_domainkey` names).

Check: `dig +short joinocelot.com db.joinocelot.com` prints `149.56.19.140` twice.

## 2 to 5. The server, in one command

On the server as root (`ssh ubuntu@149.56.19.140`, then `sudo -i`):

```bash
bash <(curl -fsSL https://raw.githubusercontent.com/dev-perceptric/ocelot/main/deploy/install.sh)
```

It checks memory and the shared Supabase files, copies these folders to `/docker`, makes fresh secrets for
`sb-ocelot` (matching `sb-arrowsterr`'s key format), asks for the Resend key, starts the stack, waits for Storage,
starts `db.joinocelot.com`, the migrate runner (and waits for every migration), the backup, and the jobs copy, web app
and worker once their images are on ghcr.io, and checks that autodeploy is running. It keeps every
`.env` that already exists, so it is safe to run again. At the end it prints the public anon key for GitHub.

### The jobs API

`api.joinocelot.com` runs in `/docker/ocelot-api`: the website's image, answering only `/v1` (`docs/m16-jobs-api.md`).
On the server as root, once `api.joinocelot.com` points at it:

```bash
bash <(curl -fsSL https://raw.githubusercontent.com/dev-perceptric/ocelot/main/deploy/add-api.sh)
```

It starts the container and checks it. autodeploy finds the folder by itself. To take it down: `cd /docker/ocelot-api && docker compose down`.

## 6. Move the data from Supabase Cloud (once)

1. Restore the paused project: https://supabase.com/dashboard/project/tqvtkdftgzlteayzbqvj → **Restore**.
2. Copy **Connect → Session pooler** (with the database password) and **Project Settings → API Keys** → the secret key.
3. On the server:
   ```bash
   cd /docker/ocelot-move
   read -rsp "Cloud DB URL: " CLOUD_DB_URL; echo; export CLOUD_DB_URL
   read -rsp "Cloud secret key: " CLOUD_SERVICE_KEY; echo; export CLOUD_SERVICE_KEY
   export CLOUD_URL=https://tqvtkdftgzlteayzbqvj.supabase.co
   bash move-from-cloud.sh
   ```
   It copies sign-ins, every `public` table and the résumé and logo files, fixes logo links and compares row counts.
   Everyone signs in again once. Delete the cloud project after a week on the VPS.

## 7. GitHub

https://github.com/dev-perceptric/ocelot/settings/variables/actions

- Variables: `NEXT_PUBLIC_SUPABASE_ANON_KEY` (printed by the install), `NEXT_PUBLIC_SUPABASE_URL` =
  `https://db.joinocelot.com`, `NEXT_PUBLIC_SITE_URL` = `https://joinocelot.com`.
- Delete the old secrets `FLY_API_TOKEN`, `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `VPS_SSH_KEY`,
  `VPS_KNOWN_HOSTS` and the variables `SUPABASE_PROJECT_REF`, `VPS_HOST` if they exist.
- **Actions → Check and deploy → Run workflow** builds both images. The server is already logged in to ghcr.io for
  the other apps; if `docker pull ghcr.io/dev-perceptric/ocelot-web:latest` is refused there, open each package on
  GitHub (Packages → ocelot-web, ocelot-worker → Package settings) and give the server's token read access, or make
  the package public (the repo is public). autodeploy starts both within 5 minutes of the pull working.

## 8. Uptime

Add `uptime/gatus-endpoint.yaml` under `endpoints:` in the `uptime` project's Gatus config with the same alerts as
the other apps, then `docker compose restart` in `/docker/uptime`.

## 8b. Résumé check (optional, Claude API)

"Optimize my résumé for this job" (`docs/m12-resume-check.md`) is on only when `ocelot-web` has an Anthropic key.
Without one the button is hidden and nothing else changes.

1. Create a key at https://console.anthropic.com → **API keys** (a workspace for Ocelot, with a monthly spend limit
   set there too).
2. On the server: `nano /docker/ocelot-web/.env`, add `ANTHROPIC_API_KEY=...`, then
   `cd /docker/ocelot-web && docker compose up -d`. `ocelot-jobs` and `ocelot-worker` don't need it.
3. Limits live in `app_settings`: `resume_check_daily_limit` (checks per person per day, 10) and
   `resume_check_monthly_usd` (all checks together per calendar month, $100). Change them with
   `docker exec sb-ocelot-db-1 psql -U postgres -c "update app_settings set resume_check_monthly_usd = 150"`.
   Admin → Billing shows this month's spend.

To turn it off, remove the key and run `docker compose up -d` again. Saved results stay for the people who ran them.

## 8c. Emails

Claritia, our own email service on the same server, sends every Ocelot email. The worker sends what's in `jobs_queue`
through its API. The sign-in server sends nothing itself: it asks the app to (`/api/email/signin`), which fills the
templates in `public/email-templates`. To set it up, run this on the server once the app is deployed. It's safe to stop
and run again:

```bash
docker run --rm --entrypoint cat ghcr.io/dev-perceptric/ocelot-web:latest emails.sh > ocelot-emails.sh && sudo bash ocelot-emails.sh
```

It asks which Claritia account should own the workspace and which address the emails come from, lists the DNS records to
add and waits for them. Then it saves `CLARITIA_API_KEY`, `CLARITIA_WEBHOOK_SECRET` and `SEND_EMAIL_HOOK_SECRET` in
`ocelot-web/.env` and the key in `ocelot-worker/.env`, writes `docker-compose.override.yml` in `sb-ocelot`, and restarts
those three containers only. Add `new-keys` at the end to replace the key and the secrets.

Bounces and spam reports come to `/api/email/events` and show in the app's log with the email's id. The addresses are in
Claritia, under Emails, Transactional, Logs. To go back to the sign-in server's own SMTP, delete the override file and
run `docker compose up -d auth` in `/docker/sb-ocelot`.

## 8d. The bot check

Cloudflare Turnstile checks that a person is signing up, logging in, asking for a code or resetting a password. Most
people never see it. It's free. The sign-in server enforces it, so bots that skip our forms are stopped too.

1. In Cloudflare, open Turnstile, choose Add widget, name it Ocelot, add the hostname `joinocelot.com` and keep Managed.
2. Copy the site key and the secret key, then run this on the server:

```bash
docker run --rm --entrypoint cat ghcr.io/dev-perceptric/ocelot-web:latest bot-check.sh > ocelot-bot-check.sh && sudo bash ocelot-bot-check.sh
```

It shows the check on the site first, then has the sign-in server ask for it, and asks you to log in to try it. If you
don't answer yes within 10 minutes, it turns itself off again, so wrong keys can't lock people out. The site key is in
`ocelot-web/.env`, the secret in `sb-ocelot/docker-compose.override.yml`.

If people can't log in (if Cloudflare is down, for example), turn it off with:

```bash
sudo bash ocelot-bot-check.sh off
```

## 9. Check it works

- [ ] https://joinocelot.com/api/health answers `{"ok":true}` with a valid certificate; `www` redirects to it.
- [ ] `curl -s https://db.joinocelot.com/auth/v1/health -H "apikey: <anon key>"` returns GoTrue's JSON.
- [ ] Sign in at https://joinocelot.com/login: the 6-digit code email arrives from `hello@joinocelot.com`.
- [ ] `docker exec sb-ocelot-db-1 psql -U postgres -c 'select count(*) from ops.schema_migrations'` matches the files
  in `supabase/migrations`.
- [ ] `docker logs ocelot-worker-worker-1` shows `ocelot worker started` and an `hourly:` line; Admin → Job boards shows
  the hourly run; `docker logs ocelot-jobs-jobs-1` shows `boards: … synced`.
- [ ] `docker logs ocelot-backup-backup-1` shows a `Done:` line; a file is in `/opt/backups/ocelot`.
- [ ] `free -m` stays under about 6.4 GB in use.

## Logs and Studio

- Logs: `docker logs ocelot-web-web-1`, `ocelot-jobs-jobs-1`, `ocelot-worker-worker-1`, `ocelot-migrate-migrate-1`, `sb-ocelot-auth-1`.
- SQL: `docker exec -it sb-ocelot-db-1 psql -U postgres`.

## Undo

`docker compose down` in each folder (add `-v` on `sb-ocelot` only to delete the database too), and point
DNS elsewhere. autodeploy leaves stopped apps alone.

## How updates reach the server

autodeploy (`/docker/autodeploy`, written by `ops/ovh-autodeploy.sh` in the blazed-kitty repo) looks through `/docker` and
`/opt` every 5 minutes, and updates each running app whose compose file uses a `ghcr.io/dev-perceptric` image. A new folder
is covered as soon as it runs, so there's no list to keep. An empty file named `.no-autodeploy` leaves a folder out.
If it isn't running, start it with `cd /docker/autodeploy && docker compose up -d`. Its log is `docker logs autodeploy`.

## Server size

Admin → Overview shows the server's free disk, free memory and load (`src/lib/serverSpace.ts`), read from inside `ocelot-web`,
so you can check for room without signing in to the server. Adds $0 a month at Beta and Growth.

The OVH SYS-1 has 6 cores and 32 GB, shared with the other apps. On the old Hostinger KVM 2, `deploy/trim-server.sh`
slowed Ocelot down to stay under its CPU limit (discovery paused, boards synced twice a week). Migration
`038_ovh_limits.sql` undid that, and `ocelot-jobs` now gets one full core. Don't run `trim-server.sh` on OVH.

Since migration `044_open_up.sql` (every role, every country), `sb-ocelot`'s database gets 2 GB with 512 MB of shared
buffers, and `ocelot-jobs` gets two cores. That stays the same at 1 million imported jobs (`065_common_words.sql`; times at 1 and 2 million are in `docs/m15-full-job-sync.md`).

**Keep the database at 2 GB.** Use `mem_limit: 2g` with `shared_buffers=512MB`, exactly as in
`deploy/sb-ocelot/docker-compose.yml`. Don't raise it: 2 GB was enough for 2 million jobs in a test, and the other apps share the server.
Don't lower it either. In December 2026 the server's copy of the file still said `mem_limit: 512m`. The 512 MB cache
then filled the whole limit, Postgres pushed into swap, queries timed out, and PostgREST (`rest`) stopped. It stayed
down for 8 days, and no jobs were updated in that time.

autodeploy only updates images, so a compose change in the repo never reaches the server by itself. Check the server
after any change to this file, and once a month:

```bash
docker stats --no-stream sb-ocelot-db-1 sb-ocelot-rest-1
```

The memory column should end in `/ 2GiB` for the database and `/ 256MiB` for `rest` (it had 128 MB until 25 December
2026, when it was 93% full). If either doesn't, copy the repo's file over and restart the database (Ocelot is
down for about 30 seconds):

```bash
cd /docker/sb-ocelot && docker compose up -d db rest
```

Also check that `rest` is running (`docker compose ps rest` in `/docker/sb-ocelot`). If it's missing, job board sync
and the worker stop, but the site still loads from its cache, so nothing looks wrong at first.

At about 100,000 jobs the database API fell over in December 2026. Search, the sitemap's job list, the hourly shown-copy
pass and job board inserts all ran past their time limits, because each one read and sorted every live job on every
call. Migration 057 changed that:

- Search reads `private.search_rows`, one short row per job that search shows (no description). A trigger keeps it in
  step with `jobs`. The word index lives there too.
- A page in the usual order (promoted first, then companies taking turns) counts each company's matches and reads only
  the companies on the page. With no search words and many matches, it walks the companies in the day's mix and takes
  each one's newest job. "Newest first" reads the newest matches straight from an index.
- The sitemap reads its job list in parts, each starting after the last job of the part before. The web app keeps the
  list in memory for an hour (the Next.js data cache refuses anything over 2 MB, so the list used to be read again on
  every sitemap request).
- The hourly `refresh_shown` checks only groups where a promotion ended or that don't have exactly one shown copy.
- Job board sync adds and closes jobs 200 at a time.

The order of results is the same as before. The one change: with "newest first", jobs posted at the very same moment
no longer take turns by company.

Measured on a copy of the schema with 331,250 jobs: 300,000 live imported jobs (50,000 of them copies, so 248,000 shown)
and 31,250 closed ones, from 6,000 companies (the biggest has 2,835 jobs), across 64 countries (40% United States), 30%
with pay and 125 promoted. Postgres 16 on one CPU core in a 2 GB memory limit, with the same settings as `sb-ocelot`
(512 MB shared buffers, 16 MB work memory). Each number is the middle of three runs, before the site's 5-minute cache.

| What | Before | After |
|---|---:|---:|
| First page, usual order | 1.6 s | 0.03 s |
| First page, newest first | 1.9 s | 0.01 s |
| Page 20 | 1.7 s | 0.09 s |
| Count of all jobs | 0.62 s | 0.03 s |
| Canada: first page and count | 0.61 s and 0.54 s | 0.07 s and 0.09 s |
| United States and engineering: first page | 0.65 s | 0.05 s |
| Keyword in 2% of jobs ("pharmacist"): first page and count | 0.62 s and 0.59 s | 0.09 s and 0.06 s |
| Keyword in 96% of jobs ("engineer"): first page and count | 2.5 s and 1.6 s | 0.75 s and 0.44 s |
| Suggestions for "eng" | 0.21 s | 0.09 s |
| Companies hiring | 0.35 s | 0.06 s |
| A role and place page's summary (United States) | 1.0 s | 0.34 s |
| Sitemap: first 1,000 jobs | 3.6 s | 0.01 s |
| Sitemap: 1,000 jobs from number 199,000 | 3.4 s | 0.01 s |
| Hourly shown-copy pass | 4.1 s | 0.07 s |
| Hourly role and place page counts | 6.0 s | 4.2 s |
| Adding 2,000 jobs in one call | 3.4 s | 1.3 s |

The page counts are the slowest hourly step left. They run about once an hour from `ocelot-jobs`, away from visitors.
Visitors' calls stop after 3 seconds. The slowest search left is a word found in almost every job, at under a second on
one core. The test data puts "engineer" in 96% of jobs, likely far more than any word in real job text.

Size: the test database took 1.36 GB before and 1.24 GB once its rows were rewritten (jobs no longer keep their own
copy of the words). Right after the migration it is bigger (1.9 GB on the test copy), since the space of the dropped
`jobs.search` column comes back only as rows are rewritten. Board sync rewrites each live imported job within about two
weeks, when it tops up its 30 days. `VACUUM FULL jobs` gets the space back at once, but it locks the table for a while
(about 25 seconds on the test copy), so run it only at a quiet time, if ever. The migration itself took 73 seconds on
the test copy.

After pulling a compose change from the repo (such as the `ocelot-jobs` CPU limit), copy the file to its folder in
`/docker` and run `docker compose up -d` there. autodeploy only updates images.
