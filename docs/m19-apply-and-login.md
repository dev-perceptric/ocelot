# Milestone 19: Applying on Ocelot, simpler login, and a clear "open" message

**Status: draft, waiting for approval. Nothing here is built.**

Goal: a company posts a job and gets CVs on Ocelot. A new candidate applies in one sitting, with no password. Nobody thinks the job board is in early access.

Done when a new candidate can open a job on a phone, send a CV and confirm with an emailed code, the company sees it on its board, and the pages about jobs no longer show "Get early access".

## What's true today

| Area | Today |
|---|---|
| Applying on Ocelot | Built in `docs/m4-applications.md` and `docs/m10-hiring.md`. New jobs can't pick it: `JobForm.tsx` still disables it as "opens soon", a placeholder from Milestone 2 |
| What we sell | `/post-a-job` promises "Applicants and notes in one workspace", which new jobs can't have yet |
| Early access | Only the data products are (the API, datasets, alerts). The yellow "Get early access" button is in the header of every public page, job pages included |
| Login | Email with password, emailed 6-digit code and password reset are live. Google is built but switched off. Apply sends visitors to `/login` before they see the form |
| CV files | Type and size are checked. No virus scan was found |

## Decisions

### Login: keep Supabase, don't move to Clerk

| Way | Trade-off |
|---|---|
| **Keep Supabase login and fill the gaps (recommended)** | Most of it works today, and accounts and access rules stay as they are |
| Move to Clerk | Ready-made screens. Every account has to be moved. The database rules call `auth.uid()` 136 times and expect a UUID, and Clerk's ids are text, so the rules that keep CVs private would need rework and retesting. The migrations also refer to `auth.users` 66 times |
| Clerk for new people only | Two login systems, and two accounts for some people |

Clerk wouldn't bring anything this plan needs. It's worth another look if big customers ask for company single sign-on.

### Applying: CV first, email code last

| Way | Trade-off |
|---|---|
| Log in, then the form | Ready now. New people meet a login page first |
| **The form, then a 6-digit code (recommended)** | People see the form at once, and every application still has a confirmed email. More to build |
| No account at all | Shortest. No tracking, no withdrawing, more spam, and it breaks the access rules |

### Early access: say it only where it's true

Keep the words for data products that aren't open, and take them off everything about jobs.

## Parts, in order

Each part is its own pull request and can go live by itself.

### 1. Turn on applying, safely

- "On Ocelot" can be picked, comes first and is the default for new jobs. "On our own site" stays. Drafts and live jobs keep what they have.
- A live job can switch either way. The usual review rule for edits still applies.
- Applicants stay visible after a job switches to the company's own site. The job filter on `/employer/applicants` lists only Ocelot jobs today, so it also needs to list jobs that have applicants.
- Imported jobs keep linking out. The database already enforces this.
- Virus scan: ClamAV in its own container with no public address. `addResume` scans before the file counts.
  - Infected: the file is removed and the person is asked for another.
  - Scanner down: the CV is accepted and marked unchecked. The company sees "Being checked" and can't open it until the worker has scanned it. If that later scan fails, the candidate gets an email asking for a new file.
  - CVs uploaded before this are scanned once by the worker.
- After posting, the company sees "Applicants will show up here" with the job's link to copy.

### 2. Fix the early access message

| Where | Change |
|---|---|
| Job board, job, company, login and employer pages | The yellow header button becomes "Post a job", replacing the plain link so it isn't there twice |
| Home, data, signals, solutions and API pages | "Get API access" while it's by invitation. "Get your API key" to `/data/account` once accounts are open |
| `/early-access` | Same address, new heading: "Get access to Ocelot's hiring data". One line says the job board is open to everyone, with links to find or post a job |
| Datasets, alerts, CRM, AI assistant | "Coming later, tell us if you'd use it" |
| Footer, mobile menu, pricing, solutions, docs and blog | Same words as above |

Opening the API to everyone is a separate switch (`data_open`). `docs/m16-jobs-api.md` lists what comes first under "Before anyone pays", including making the code private. The GitHub repository is still public. Recommended: finish that list, open free accounts, then switch on sales.

### 3. Finish login

- Google: switch on what's built (`docs/setup.md`). Needs a Google client ID and secret.
- LinkedIn: add it as a second button, using Supabase's own support for it. It only signs people in, and doesn't import a profile.
- Bot check (Cloudflare Turnstile) on sign up, code emails and password reset, since part 4 lets anyone ask for a code from a job page.
- Limits on code emails, per address and per connection.
- One account per confirmed email, whichever way someone logs in. Tested, because a mistake here would open someone else's CVs.

### 4. CV-first application

What a new candidate sees:

```
Marketing Manager at Delta Digital
Already have an account? Log in

1  Your CV        [ Drop a PDF or Word file ]
2  You            Name / Email / Phone (optional)
3  Questions      Can you work in Vietnam?  (Yes) (No)
                  Note to the company (optional)
                  [ Continue ]

   Check your email
   We sent a code to mai@example.com   [ _ _ _ _ _ _ ]
                  [ Send application ]

   Sent to Delta Digital
   What they got: CV, name, email, answers
   [ Track this application ]
```

Rules:
- The CV stays in the browser until the code is right. Then the person is signed in, the file goes to their own private folder, and the existing `addResume` and `apply_to_job` do the rest. No new way into the applications table.
- Typed answers survive a refresh in that tab. A CV has to be chosen again, and the form says so.
- If the code is right but sending fails, "Try again" doesn't ask for another code.
- The code screen says the same thing whether or not the email has an account.
- Someone who already applied sees the date and a link to that application.
- New people skip the "What brings you here?" page and are set up as job seekers. Existing choices aren't changed.
- The Terms and Privacy line sits above the button that sends the code.
- Google and LinkedIn are offered at the top only, because leaving the page would lose the chosen file.
- Signed-in people see today's form, with their CV already picked.

### 5. Make it better for companies

- Ready-made questions: right to work in the country, start date, years of experience, salary hope. Still five at most.
- New applicant emails: the first for a job arrives at once, and later ones are grouped into one a day. Each teammate can choose every time, daily or off.
- "Share this job": copy link, LinkedIn, email.
- Overview nudge when an applicant has waited 7 days with no reply.

Left out: AI scoring, auto-reject, applying to imported jobs on Ocelot, and importing LinkedIn profiles.

## Tests

- `tests/db/boundaries.sql`: another company can't open a CV, an unchecked CV can't be opened, and two login methods with one email reach one account only.
- `tests/e2e/apply.cjs`: a new person, an existing account, a wrong code, an expired code, a failed send, already applied, a closed job, and a phone screen.
- `tests/e2e/jobs.cjs`: post on Ocelot, switch both ways, applicants still there.
- One full run on the live site with our own company and our own CV before telling employers.

## What's needed from the owner

| Needed | For |
|---|---|
| Google client ID and secret | Part 3 |
| LinkedIn app with sign-in | Part 3 |
| Cloudflare Turnstile keys | Part 3 |
| `hello@joinocelot.com` reaching a real inbox | Before telling employers |
| A lawyer's look at `docs/legal.md`, mainly points 3, 4 and 10 | Before a wide launch |
| The steps in `docs/m16-jobs-api.md`, "Before anyone pays" | Opening the API |

## Rollout and turning it off

Part 1 goes to our own test company, then a few founding employers, then everyone. An admin switch, "Applications on Ocelot", stops new jobs from choosing it. Jobs already using it keep working.

Watch for two weeks: applications started and sent, code emails that fail, CVs the scanner refuses, and time to first reply. Counts only, with nothing about who.

## Running cost

| Item | Beta (50 employers, 1,000 candidates) | Growth (500 employers, 20,000 candidates) |
|---|---:|---:|
| Virus scanner on the current server, about 1 to 2 GB of memory (check there's room) | $0 | $0 |
| Code emails, at $0.10 per 1,000 | under $1 | under $5 (check) |
| Google, LinkedIn sign-in and Turnstile | $0 (check) | $0 (check) |
| **Milestone 19 adds** | **under $1** | **under $5** |
| **Ocelot in total, from about $10 and $242 in `docs/plan.md`** | **about $11** | **about $247** |
