# Milestone 9: A better job search for signed-in people

Goal: Find jobs knows what the person wants and remembers what they've done. Done when a signed-in person sees new jobs that fit them on Home, can search with their profile in one tap, can hide what they don't want, and can pick up where they left off.

Rules that hold across every part:
- Everything personal here (job matches, hidden jobs, viewed jobs, followed companies) belongs to the person alone. Row level security keeps it so, and `tests/db/boundaries.sql` proves it.
- Search stays one shared, cached query (`src/lib/queries.ts`). Personal parts are added as filters or applied after the search, never by changing what other people see.
- Find jobs inside the workspace (`/app/jobs`) is the same search as `/jobs`, with the sidebar kept and every link staying there.

## Parts

Each ships as its own pull request.

### 1. Job matches

| Item | Detail |
|---|---|
| What's kept | Job areas (`profiles.match_areas`), levels (`match_levels`) and lowest yearly pay (`match_min_pay`), plus the workplaces (`open_to`) and countries (`work_countries`) already on the profile. Private like the rest of the profile; applications don't copy them |
| Setup on Home | A card for people with no matches yet: job areas, workplace, countries, lowest pay and level, with a live count of matching jobs. "Fill in from my résumé" takes job areas from the résumés' tags (the default first), a level from years of experience, and workplaces and countries from the profile, and says where each came from. "Skip for now" stops Home asking (`preferences.matches_skipped`) |
| Profile | A "Job matches" section to change areas, levels and pay. Workplaces and countries stay in the profile form above it |
| New jobs for you | On Home: the best matches posted this week, with a count and "See all". Open to offers shows the top three; Paused and Got a job show none |
| Use my profile | A switch on Find jobs (`?mine=1`). Each part of the profile is a chip that can be taken out (`?off=area,pay`). A filter the person sets themselves wins over the profile. Role and place pages don't apply |
| Search | `search_jobs` and `search_jobs_count` take several countries (`countries`) and job areas (`categories`) at once, and `since` (published after) for later parts |
| Alerts | A saved search made with Use my profile saves `mine` (and `off`). `alert_jobs` reads the profile when the alert goes out, so alerts follow the profile as it changes |
| Notes on cards | Each card on Find jobs and Home says how the job fits: "Pay meets your $100k", "Remote OK in Canada", "Senior fits your level", or what doesn't fit (`matchNotes` in `src/lib/matches.ts`) |
| Find jobs in the workspace | `/app/jobs`. The sidebar's Find jobs goes there, with Use my profile on once matches are set |

### 2. Hiding, viewed jobs and tabs

| Item | Detail |
|---|---|
| Hide | Each card's "…" menu: "Not interested in this job" or "Hide all jobs from (company)", with Undo on the toast. Stored in `hidden_jobs` and `hidden_companies` (owner only, up to 5,000 jobs and 500 companies). Find jobs and Home's "New jobs for you" leave them out after the shared search runs |
| Tabs | For signed-in people on Find jobs: All, New since your last visit, Saved, Hidden, each with a count (`?tab=`). Saved lists live jobs still in play in the tracker. Hidden lists what was hidden, each with Show again |
| Last visit | `mark_jobs_seen()` starts a visit when Find jobs opens more than 30 minutes after the last time, and returns when the visit before started; a first visit counts the last day. Search's `since` uses it |
| Viewed | Opening a job (the panel or its page) records it in `viewed_jobs`; the list dims viewed jobs and says "Viewed". Kept 180 days |
| Already in your tracker | A job whose title and company match a card the person added themselves says "Already in your tracker from another site", with its stage and a link to the card (`outsideMatches` in `src/lib/tracker.ts`) |
| Closing soon | Live jobs ending within a week show "Closes today", "Closes tomorrow" or "Closes in N days" |
| Keys | With a job open on a wide screen: J and K (or the arrows) move, S saves, H hides, Esc closes, ? shows the keys |

### 3. Saved searches and followed companies on Home

| Item | Detail |
|---|---|
| Saved searches on Home | Up to six, each with its email setting (or "Alerts paused" when the search status says so) and how many jobs are new since it was last opened from Home (`saved_searches.viewed_at`). Opening one goes to Find jobs in the workspace and starts its count again |
| Follow a company | A Follow button on job pages, the side panel and company pages (`company_follows`, owner only, up to 500). The company never sees who follows it |
| Companies you follow | On Home: each company's open jobs and how many are new since the person's last Find jobs visit |
| Remind me to apply | Saving a job (card, panel, job page or the S key) offers "Remind me to apply" on the toast: a task on the card for tomorrow at 9:00 in the person's time zone, emailed by task reminders |
| Similar jobs | The side panel lists up to three jobs in the same role (or area) at other companies |

## Running cost

| Item | Beta (50 employers, 1,000 candidates) | Growth (500 employers, 20,000 candidates) |
|---|---:|---:|
| New profile columns | $0 | $0 |
| Searches with a person's matches (cached for 5 minutes and shared by everyone with the same matches) | $0 | $0 |
| Follows and saved-search visit times | $0 | $0 |
| Home counts (cached searches, a few per visit) | $0 | $0 |
| Hidden and viewed rows (viewed kept 180 days; about 200 rows per active person) | $0 (about 0.2 million rows) | $0 (about 4 million rows, well inside the server) |
| **Milestone 9 adds** | **$0** | **$0** |
