# Milestone 15: Reading job boards in full

Goal: every open job on every board Ocelot knows, with no page read twice without a reason. Done when a big board comes in whole, a job closes only when it has left its board, and the imported jobs can grow past 300,000.

This is the ground for the paid jobs API: customers will pay for each job and trust its closing date.

## Why

A sample of about 950 boards from the list (22 December 2026) points to roughly 1 million open jobs on it, before leaving out copies and places Ocelot doesn't cover. iCIMS couldn't be sampled. The site showed 281,602. What held it back:

| Problem | What happened |
|---|---|
| 40 jobs a board on the systems that need a page per job (Workday, BambooHR, Breezy, Rippling, Jobvite, JazzHR, iCIMS) | Workday alone has about 530,000 jobs (400,000 to 670,000), and Ocelot could take about 109,000 |
| Jobs past the 40 looked gone | Ten new jobs at the top of a list closed ten open ones at the bottom. A page that didn't load closed its job too |
| One database answer holds 1,000 rows | A board with more than 1,000 saved jobs failed at every sync |
| SmartRecruiters text for the first 60 jobs only | The rest had no text, and a job that slid past 60 lost the text it had |
| "Slow down" (429) taken for "no board here" | Workable boards were put off for a month |
| Every job page opened at every sync | Nearly all of that work found nothing new |

## Approaches

| Way | Trade-off |
|---|---|
| Raise the 40-job limit | One line, but every page is opened again every day: about 500,000 a day on Workday alone |
| **List everything, open only what's new (picked)** | A list page holds 20 to 100 jobs, so knowing what's on a board is cheap. An edit to a job's text can take up to two weeks to show on these boards |
| Buy a jobs feed | No reading at all, but a monthly bill, and Ocelot would sell someone else's data |

## How it works

| Item | Detail |
|---|---|
| Lists | Each reader (`src/lib/ats/readers.ts`) lists the whole board, up to 10,000 jobs, and says whether the list is complete. Workday gives its total on the first page only, starts over past the end, and stops at 2,000 for some companies; those are read one job family at a time. Jobvite's "Show More" pages are followed |
| Opening pages | Only new jobs, up to 1,000 a board in one sync. A board with more comes back 4 hours later. Each saved job is opened again once every two weeks for edits, each on its own day (`recheckNow` in `src/lib/ats/plan.ts`) |
| Jobs not for Ocelot | Kept in `job_sources.refused`, so their pages aren't opened again until their two-week day |
| Feeds with every job in full (Greenhouse, Lever, Ashby and others) | `job_sources.feed_hash` holds the last feed's fingerprint. The same one again ends the sync there. Raise `READ_VERSION` in `sync.ts` after changing how feeds are read |
| Closing | Only when the whole list was read and the job isn't on it. When part of a list is missing, nothing closes, and jobs not seen for 30 days end by themselves |
| Pace | `src/lib/ats/pace.ts` spaces out requests to each system (each Workday data center apart). "Slow down" doubles the gap and adds a pause; good answers bring the speed back. After five in a row, or a long wait the system asks for, its boards wait for a later run and keep their place |
| The hourly run | Up to 33 minutes of syncing (12 boards at a time, at most 4 of one system), 8 of finding boards and 8 of logos. It used to sync for 10 minutes and at most 1,000 boards |
| The cap | `app_settings.max_imported_jobs` now holds for every new job, on boards already added too. It used to stop only new boards |

## Tests

- `npm test`: `tests/pace.test.ts` and `tests/syncPlan.test.ts`.
- `npm run test:sync`: the real sync on a real database, with stand-in boards. Needs Docker and a local Postgres.

## The cap: 500,000 now, 1 million next

Measured on 22 December 2026 on Postgres 16 with one CPU core, a 2 GB memory limit and the settings of `sb-ocelot`. The jobs carry real text from 841 posts (about 5,400 characters each), at 25,000 companies. Each number is the middle of three runs, with nobody else using the database.

| What | 500,000 jobs | 1,000,000 jobs |
|---|---:|---:|
| First page | 0.04 s | 0.04 s |
| Newest first | 0.38 s | 0.77 s |
| Count of all jobs | 0.05 s | 0.09 s |
| A tool ("salesforce"): first page | 0.22 s | 0.45 s |
| A word in most jobs ("experience"): first page | 0.91 s | 2.36 s |
| Hourly shown-copy pass | 0.09 s | 0.22 s |
| Hourly page counts | 2.5 s | 4.7 s |
| Database on disk | 5.9 GB | 11 GB |

A limit of 4 GB gave the same times at 1 million, so more memory doesn't help. Visitors' calls stop after 3 seconds, and a very common word is close to that at 1 million, so it helps to speed that search up first. After that, the last step is one line:

`docker exec sb-ocelot-db-1 psql -U postgres -c "update app_settings set max_imported_jobs = 1000000"`

Closed jobs are kept, because they're the history the paid data needs. The database and its 14 nightly backups keep growing with them, so check Free disk in Admin → Overview once a week at first.

## Good to know

- Two Workday data centers (wd1 and wd5) turned away about half the test requests, even at one a second, while wd12 took four a second. The tests ran from a shared cloud address, so the server may be treated differently. After the first day, look at Admin → Job boards for boards that were asked to slow down.
- Filling up to the cap takes days, since each board opens at most 1,000 new jobs at a time.

## Running cost

It uses the server and database Ocelot already has, and no paid service.

| | Beta (50 employers, 1,000 candidates) | Growth (500 employers, 20,000 candidates) |
|---|---:|---:|
| Added each month | $0 | $0 |
| Ocelot in total (`docs/plan.md`) | about $30 | about $325 |
