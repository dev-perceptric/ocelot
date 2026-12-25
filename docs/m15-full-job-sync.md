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
| Opening pages | Only new jobs, up to 500 a board in one sync. A board with more comes back an hour later (1,000 and 4 hours until milestone 17). Each saved job is opened again once every two weeks for edits, each on its own day (`recheckNow` in `src/lib/ats/plan.ts`) |
| Jobs not for Ocelot | Kept in `job_sources.refused`, so their pages aren't opened again until their two-week day |
| Feeds with every job in full (Greenhouse, Lever, Ashby and others) | `job_sources.feed_hash` holds the last feed's fingerprint. The same one again ends the sync there. Raise `READ_VERSION` in `sync.ts` after changing how feeds are read |
| Closing | Only when the whole list was read and the job isn't on it. When part of a list is missing, nothing closes, and jobs not seen for 30 days end by themselves |
| Pace | `src/lib/ats/pace.ts` spaces out requests to each system (each Workday data center apart). "Slow down" doubles the gap and adds a pause; good answers bring the speed back. After five in a row, or a long wait the system asks for, its boards wait for a later run and keep their place |
| Rounds | Up to 55 minutes of syncing (24 boards at a time) with finding boards and up to 8 minutes of logos beside it, one round after another since 25 December 2026 (`docs/m17-two-million-jobs.md`, "Nonstop"). Before that it was once an hour: 41 minutes, then 8 of logos (33, 12 and 8 until milestone 17). It used to sync for 10 minutes and at most 1,000 boards |
| The cap | `app_settings.max_imported_jobs` now holds for every new job, on boards already added too. It used to stop only new boards |

## Tests

- `npm test`: `tests/pace.test.ts` and `tests/syncPlan.test.ts`.
- `npm run test:sync`: the real sync on a real database, with stand-in boards. Needs Docker and a local Postgres.

## The cap: 1 million

It went to 500,000 with migration 064 and to 1 million with migration 065, once searches for common words were fast enough.

Measured on 22 December 2026 on Postgres 16 with one CPU core, a 2 GB memory limit and the settings of `sb-ocelot`. The jobs carry real text from 841 posts (about 5,400 characters each), at 25,000 companies, 40 of the jobs promoted. Nobody else was using the database, and each number is a repeat run: the first one after a restart reads from disk and took up to 2.4 s.

| What | 1 million, before | 1 million, now | 2 million, now |
|---|---:|---:|---:|
| A word in most jobs ("experience"): first page | 2.25 s | 0.13 s | 0.38 s |
| Its total | 0.87 s | 0.42 s | 0.74 s |
| Its newest jobs | 1.97 s | 0.36 s | 0.72 s |
| "Manager": first page | 1.02 s | 0.34 s | 0.81 s |
| A tool ("salesforce"): first page | 0.39 s | 0.21 s | 0.54 s |
| Newest jobs, no words | 0.75 s | 0.01 s | 0.01 s |
| Suggestions after two letters ("ma") | 1.29 s | not measured | 0.67 s |
| Numbers for a page about all jobs (kept 6 hours) | 1.39 s | 1.04 s | 1.75 s |
| Hourly page counts | 4.7 s | 4.7 s | 8.8 s |
| Database on disk | 11 GB | 11 GB | 23 GB |

Visitors' calls stop after 3 seconds.

### Common words

"Experience" is in 94 of 100 jobs. The word index finds them all in 0.15 s, but search then listed every match to drop repeats, read every row again, compared every title and copied it all aside, to show 20 jobs. Three ways to fix it:

| Way | Trade-off |
|---|---|
| Ask the word, title and company indexes in one go | Tried, and it took 14 s: Postgres unpacks the word list of every match to check it again |
| A separate search engine | Fast at any size, but one more thing to run, keep in step and pay memory for |
| **Build the page from title matches first (picked)** | More steps inside `search_jobs`, checked by comparing it with the full list |

A company's title match always comes before other companies' jobs, so most pages need nothing else: 7,218 companies have "experience" in a title, enough for 360 pages. The order of results is the same as before (checked against the old code on 190 pages at 1 million jobs and 189 at 2 million, and `tests/db/boundaries.sql` compares every page of a small set).

Two letters in the search box now suggest words that start with them. Three or more match anywhere, as before.

### Going to 2 million

The database is ready for it. The known boards aren't: they have roughly 1 million open jobs, so new career page systems come first. When it's time, look at Free disk, then run:

`docker exec sb-ocelot-db-1 psql -U postgres -c "update app_settings set max_imported_jobs = 2000000"`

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
