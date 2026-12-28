# Ocelot build plan

Goal for the first milestone: an employer publishes a real job, a candidate finds it and applies, the candidate tracks it, and the employer replies. Everything else is built around making that loop happen again and again.

## Product areas

| Area | Name in the product | Routes |
|---|---|---|
| Public marketplace | Jobs | `/`, `/jobs`, `/jobs/[slug]`, `/companies/[slug]` |
| Candidate workspace | My search | `/app`, `/app/tracker`, `/app/tasks`, `/app/profile`, `/app/resumes`, `/app/settings` |
| Employer workspace | For employers | `/for-employers`, `/post-a-job`, `/pricing`, `/employer`, `/employer/jobs`, `/employer/jobs/new`, `/employer/jobs/[id]/applicants`, `/employer/company`, `/employer/team`, `/employer/billing` |
| Admin | — | `/admin` (review queue, reports, suspensions, audit log) |
| Auth | — | `/login`, `/signup`, `/auth/callback` |

One account can be a candidate and also a member of one or more companies. Employer access comes only from `org_members`.

## Data model (Supabase Postgres)

| Table | Holds | Who can read | Who can write |
|---|---|---|---|
| `profiles` | Name, headline, location, preferences | Owner. Employers see a snapshot only through an application | Owner |
| `orgs` | Company: name, slug, logo, site, about, `verified_email_domain`, `verified_business` | Public when it has a live job | Members (owner, admin) |
| `org_members` | user, org, role (owner, admin, member) | Members of that org | Owner, admin |
| `jobs` | Title, slug, description, category, seniority, employment type, workplace (on-site, hybrid, remote), eligible countries, time zones, salary min/max/currency/period, apply method (ocelot or external URL), `status`, `published_at`, `expires_at`, `source` | Public when `status = 'published'`. Members always | Members. Status changes only through server functions |
| `job_questions` | Screening questions per job | Public with the job | Members |
| `applications` | candidate, job, org, `hiring_stage`, `snapshot` (profile and answers at send time), `resume_id`, `submitted_at` | The candidate and that org's members | Candidate inserts. Members change `hiring_stage` only |
| `application_events` | Stage changes and messages on an application | Same as the application | Server only |
| `application_notes` | Private hiring notes | That org's members only | Members |
| `tracker_items` | Candidate's private card: optional `job_id`, optional `application_id`, title, company, URL, salary, location, `stage`, contacts, notes, `resume_id` | Owner only | Owner |
| `tracker_events` | Timeline of a tracker item | Owner only | Owner, server |
| `tasks` | Due date, title, done, optional tracker item | Owner only | Owner |
| `interviews` | Date, link, prep notes on a tracker item | Owner only | Owner |
| `documents` | Résumé files and versions (path in private bucket) | Owner. Org members only through a signed link for an application | Owner |
| `saved_jobs` | candidate, job | Owner | Owner |
| `saved_searches` | Query, filters, alert frequency | Owner | Owner |
| `orders` | Stripe session, package, amount, status | Org members | Server only (webhook) |
| `entitlements` | Listing credits and featured days per org | Org members | Server only |
| `reports` | Job or company reported, reason, status | Reporter, admins | Anyone signed in inserts. Admins update |
| `audit_events` | Admin and sensitive actions | Admins | Server only |
| `jobs_queue` | Background work: alerts, expiry, emails, retries | Server only | Server only |

States:
- Job: `draft → pending_review → published → closed / expired`, plus `rejected` and `suspended`.
- Hiring stage (employer): `new → reviewing → interviewing → offer → hired`, plus `rejected` and `withdrawn`.
- Tracker stage (candidate): `saved → applied → interviewing → offer → accepted`, plus `rejected`, `withdrawn` and `archived`.

Links between the two sides:
- A native application creates or links a tracker item (`tracker_items.application_id`). The candidate sees employer updates on that card. Hiring stage changes never move the tracker stage.
- An external job gets a tracker item with no application.
- Clicking an external Apply link opens the page, then asks "Did you apply?" before the card moves to Applied.
- `applications.snapshot` freezes what the employer received. Later profile edits never change it.

Search: Postgres full-text search on `jobs` (a generated `tsvector` column over title, company and description, with a GIN index), plus plain column filters. Move to a search service only if speed or ranking needs it.

## Background work

One small worker (`ocelot-worker` on the VPS) reads `jobs_queue` (same pattern as Claritia and Omniscient). Tasks:
- Expire jobs past `expires_at`.
- Send saved-search alerts (daily or weekly).
- Send application emails (sent, new applicant, stage changed).
- Task reminders for candidates.
- Retry failed emails and webhooks.
- Weekly jobs digest.

## Payments

- Stripe Checkout, one-time payments. Packages: Standard listing $49 for 30 days, Featured $99 for 30 days (7 days promoted plus the next digest). Founding employers get free credits during beta.
- The webhook is signed and idempotent (store the Stripe event id, ignore repeats).
- A paid job goes live only after both payment and review pass. The 30 days start at publish.
- A rejected paid listing keeps its credit for a fixed version, or gets a refund on request.
- Stripe availability: Stripe does not support businesses based in Vietnam. Ocelot bills from Perceptric LLC, a US company (Delaware), through its Stripe account named Ocelot. Setup and what's left to do: `docs/setup.md`.

## Trust and safety

- First-time employers go through review. Trusted orgs can publish right away later.
- "Email verified" (work email on the company domain) and "Company verified" (checked by an admin) are separate labels.
- Every job page has a Report button. No listings that charge candidates fees.
- File uploads: PDF and DOCX only, 5 MB max, checked type, private bucket.
- Account export and delete in settings.
- Candidate pages, tracker pages and résumés are `noindex` and never in the sitemap.

## SEO

- Job pages carry `JobPosting` structured data matching the visible listing, with `applicantLocationRequirements` and `jobLocationType` for remote roles, and `validThrough`.
- Expired jobs: remove the structured data and show "This role has closed", or return 410 after a grace period.
- XML sitemap of live jobs and companies. Role and location pages only where real jobs exist.

## Milestones

Each milestone ends with tests on its access rules.

| # | Milestone | What ships | Done when |
|---|---|---|---|
| 0 | Setup | Supabase project, Fly apps, domain, Resend, repo skeleton, all tables with access rules and tests, CI deploy, worker | `joinocelot.com` serves the app from Fly. Code done; accounts per `docs/setup.md` |
| 1 | Foundation (`docs/m1-foundation.md`) | Shared parts, email code and Google sign-in, profile, company settings and invites, email pipeline, admin, delete and export, backups, monitoring, places and categories | A user can sign up, make a company and invite a teammate. Tests prove one org can't read another |
| 2 | Marketplace (`docs/m2-marketplace.md`, done) | Job form, preview, review queue, job and company pages, search and filters, report button | An employer publishes a reviewed job and it shows in search |
| 3 | My search (`docs/m3-my-search.md`, done) | Tracker board and list, add external job by URL, notes, tasks, interviews, résumé upload | A candidate tracks Ocelot jobs and outside jobs together |
| 4 | Applications (`docs/m4-applications.md`, done) | Apply on Ocelot, screening answers, snapshot, applicant pipeline, emails | The full loop works end to end |
| 5 | Billing and alerts (`docs/m5-billing-alerts.md`, done) | Stripe Checkout, webhook, credits, saved-search alerts, weekly digest | A paid job goes live only after payment and review |
| 6 | Private beta (job board sync: `docs/job-boards.md`) | Founding employers, 50–100 live jobs, fixes | The loop runs with real people |
| 8 | Résumés and search status (`docs/m8-resumes-and-status.md`) | Résumés tagged by job area and picked for each job, résumé results, job search status | Ocelot picks and records the résumé for every application, and alerts follow the search status |
| 9 | A better job search (`docs/m9-job-search.md`) | Job matches, Use my profile, Find jobs in the workspace, hiding and viewed jobs, tabs, saved searches and followed companies on Home | A signed-in person sees new jobs that fit them on Home and can hide what they don't want |
| 10 | A better hiring workspace (`docs/m10-hiring.md`) | Overview with what needs you, job views and applicants, job form preview and checklist, screening flags, applicant board and review, team ratings, rejection notes, interview invites | An employer sees what needs them and moves applicants along quickly and kindly |
| 11 | Résumé builder (`docs/m11-resume-builder.md`) | A form with a live preview that makes a clean PDF résumé and adds it to the person's résumés | A person with no résumé makes one in Ocelot and applies with it |
| 12 | Résumé check (`docs/m12-resume-check.md`) | "Optimize my résumé for this job": match score, missing keywords and honest rewrites from Claude Haiku 5.5, saved for the candidate, with daily and monthly limits | A candidate checks a résumé against a job and can open the result again later |
| 13 | Data home page (`docs/m13-data-homepage.md`) | A home page about hiring and tech data with live numbers, the job board in its own tab, and an early access form | A visitor looks up a tool on the home page, sees the jobs behind it and can ask for early access |
| 14 | Data, solutions and signals pages (`docs/m14-data-pages.md`) | A page each for jobs, tech stacks and buying signals with live lookups, 14 solutions pages, 19 signals pages, and menus that lead to them | A visitor looks up any tool, topic or company, reads the sentence behind a match, and finds the page for their kind of business |
| 15 | Reading job boards in full (`docs/m15-full-job-sync.md`) | Whole boards instead of 40 jobs, only new job pages opened, right closing dates, a pace that adjusts to each system, and room for 1 million jobs with fast search | A big board comes in whole, and a job closes only when it has left its board |
| 16 | The API (`docs/m16-jobs-api.md`; parts 1 to 6 built) | Posting and closing dates for every job, then keys, credits, the API itself, card payments, company data (tools, topics and buying signals) and the public docs at `/docs/api` | A stranger goes from the docs page to their first jobs in five minutes and never pays twice for the same job |
| 17 | Two million live jobs (`docs/m17-two-million-jobs.md`, steps 1 and 2 live) | The waiting Workday boards let in, new readers starting with Oracle, new companies from the web crawl every month, and room for 2 million jobs | More than 2 million live jobs, every system read in the last 48 hours, and search as quick as today |

Planning estimate for one full-time developer: 10–14 weeks to public beta.

## Running cost

Monthly totals. Anything not confirmed on the vendor's own page is marked "check".

| Item | Beta (50 employers, 1,000 candidates) | Growth (500 employers, 20,000 candidates) |
|---|---:|---:|
| Self-hosted Supabase on the server (`/docker/sb-ocelot`) | $0 | $0 |
| Nightly backups (`ocelot-backup`, on the server; Backblaze B2 copy optional) | $0, B2 under $1 (check) | $0, B2 about $1 (check) |
| OVH SYS-1 (6 cores, 32 GB, Beauharnois, Canada): web app (768 MB), `ocelot-jobs` for the job board sync (1 GB, two cores), worker (256 MB) and Supabase, already paid and shared with other projects | $0 extra (check the OVH invoice) | $0 extra (check the OVH invoice) |
| Email through Claritia, our own service, on Amazon SES at $0.10 per 1,000: about 3,300 a month at Beta and 63,000 at Growth | under $1 (check) | about $7 (check) |
| Stripe fees (US account: 2.9% + 30¢ per card payment, plus 1.5% for cards from outside the US; figured with half the cards from outside the US) | about $4 on $100 of sales (check) | about $125 on $3,000 of sales (check) |
| Sentry errors (free tier) | $0 | $26 (check) |
| PostHog analytics (free tier) | $0 | $0 (check) |
| Domain joinocelot.com (about $12 a year) | $1 | $1 |
| Claude tokens: résumé check, Claude Haiku 5.5 at about $0.0017 a check, 2,400 checks at Beta and 48,000 at Growth (`docs/m12-resume-check.md`; capped by `resume_check_monthly_usd`) | about $4 (check) | about $82 (check) |
| Data home page and early access (`docs/m13-data-homepage.md`): the same server and database | $0 | $0 |
| Data and solutions pages (`docs/m14-data-pages.md`): the same server and database | $0 | $0 |
| Reading job boards in full (`docs/m15-full-job-sync.md`): the same server and database | $0 | $0 |
| Job dates, accounts, keys, credits, the calls, card payments, company data and the public docs, parts 1 to 6 of the API (`docs/m16-jobs-api.md`): the same server and database. The API's Stripe fees are added when sales open: about $12 at Beta and $269 at Growth (check) | $0 | $0 |
| Two million live jobs (`docs/m17-two-million-jobs.md`, a plan): the same server and database, and a free public web crawl | $0 | $0 |
| **Total** | **about $10** | **about $242** |

The résumé check is the only AI so far, and it is off until `ANTHROPIC_API_KEY` is set. When URL extraction for outside jobs is added (Milestone 7 or later), add its token cost here.
