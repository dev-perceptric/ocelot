# Milestone 16: The API (plan)

Goal: a developer or a data team can sign up, get a key, search Ocelot's jobs and the companies behind them, and pay for what they take. Done when a stranger can go from the docs page to their first jobs in five minutes, buy credits by card, and never pay twice for the same job.

**Status: approved on 22 December 2026. Part 1 (dates) is live. Part 2 (accounts, keys and credits) is live. Part 3 (the calls) is live, and open to everyone from migration 084 (`app_settings.data_open`; Admin → API → Pause sign-ups closes it again). Part 4 (buying credits by card) is built, with sales switched off until the list under "Before anyone pays" is done. Part 5 (company data: tools, topics and buying signals) is live. Part 6 (the docs) is built, and the invitation to the early access list waits for the list under "Before anyone pays". The pricing page went up before part 6, and changes by itself when the API and sales are switched on.**

## Who it's for

| Customer | What they do with it |
|---|---|
| Job boards | Fill a board with fresh jobs, and take them down when they close |
| Sales and recruiting tools | Show which companies are hiring, and for what |
| Agencies and data teams | Pull lists such as "companies in Canada hiring for Salesforce this week" |

What makes it worth choosing: jobs come straight from the employer's own career page, closing dates come from the board itself, and the same job is never charged twice within 90 days.

What it leaves out: anything about candidates, applications or résumés. Jobs that companies post on Ocelot themselves stay out too, until the terms ask those companies.

## Ways to build it

| Way | Trade-off |
|---|---|
| Open the database's own API to customers | Quickest to start. There's no good place to count credits, and any change to a table would break customers |
| **A small API in the same app, in its own container at `api.joinocelot.com` (picked)** | Uses the search, payments and sign-in Ocelot has. A busy customer can't slow the website down. It shares the one database |
| A separate service with its own search engine | Best past 2 to 3 million jobs. It needs another 2 to 4 GB of memory (an estimate) and a second copy of the data to keep in step |
| Sell through an API marketplace | They bring some buyers. They also take a share of each sale and own the customer |

The second way can grow into the third later without customers noticing, because they only ever see `/v1`.

## What customers call

| Call | What it gives | Credits |
|---|---|---:|
| `POST /v1/jobs/search` | Full jobs, newest first, up to 100 at a time | 1 per job |
| `POST /v1/jobs/count` | How many jobs a search finds, so people know the cost first | Free |
| `GET /v1/jobs/{id}` | One job, open or closed | 1 |
| `POST /v1/jobs/status` | Open, closed (with the date) or removed, for up to 1,000 jobs the customer already has | Free |
| `POST /v1/companies/search` | Companies by tool, topic, signal and what they're hiring for, up to 100 at a time | 3 per company |
| `POST /v1/companies/count` | How many companies a search finds | Free |
| `GET /v1/companies/{id}` | One company, with the sentence behind every tool and topic | 3 per company |
| `GET /v1/companies?q=` | Find a company and its id | Free |
| `GET /v1/lists` | The words filters accept: tools, topics, signals, countries, job areas, roles | Free |
| `GET /v1/credits` | Credits left, when they end, and use by day | Free |

A search looks like this:

```
POST https://api.joinocelot.com/v1/jobs/search
Authorization: Bearer ocelot_live_...

{ "words": "salesforce", "countries": ["CA"], "first_seen_after": "2026-12-15", "limit": 25 }
```

```
{
  "jobs": [{
    "id": "...", "title": "Salesforce Administrator", "status": "open", "url": "https://...",
    "posted_at": "2026-12-14", "first_seen_at": "2026-12-16T09:12:00Z", "closed_at": null,
    "company": { "id": "...", "name": "...", "website": "...", "industry": null },
    "workplace": "hybrid", "places": ["Toronto"], "regions": ["CA-ON"], "countries": ["CA"],
    "area": "sales", "role": null, "level": "mid", "type": "full_time",
    "pay": { "min": 80000, "max": 95000, "currency": "CAD", "period": "year" },
    "description": "...", "apply_url": "https://..."
  }],
  "next": "...", "credits": { "used": 25, "left": 1975 }
}
```

- Filters are the ones job search has: words, company, countries, city, region, workplace, area, role, level, type, pay and dates.
- `next` starts the following page exactly where the last one ended, so new jobs coming in don't cause repeats or gaps.
- A daily pull is one search with `first_seen_after`, going back two days. A board's jobs are dated from when its reading started and show up some minutes later, so asking only for "newer than my last job" would miss some. The overlap is free.
- Search and count cover open jobs. A filter Ocelot doesn't know is an error, because ignoring a typo would send, and charge for, the wrong jobs.
- Mistakes get a plain sentence and a fixed code, for example `not_enough_credits: This page has 25 new jobs and you have 13 credits. Ask for 13 or fewer, or add credits.`

A company search looks like this, and "About part 5" says how it works:

```
POST https://api.joinocelot.com/v1/companies/search
{ "tools": ["salesforce"], "countries": ["US"], "areas": ["sales"], "limit": 25 }
```

```
{
  "companies": [{
    "id": "...", "name": "...", "website": "...", "industry": null, "ocelot_url": "https://joinocelot.com/companies/...",
    "open_jobs": 42, "areas": [{ "id": "sales", "open_jobs": 12 }], "levels": [...], "countries": [...],
    "tools": [{
      "id": "salesforce", "name": "Salesforce", "group": "CRM", "open_jobs": 9, "areas": ["sales"],
      "first_seen_at": "2026-12-02T09:12:00Z", "last_seen_at": "2026-12-22T10:00:00Z",
      "job": { "id": "...", "title": "...", "url": "https://..." }, "quote": "You'll keep Salesforce tidy."
    }],
    "topics": [...], "signals": [...], "matching_jobs": 7
  }],
  "next": "...", "credits": { "used": 75, "left": 1925 }
}
```

## Credits

- 1 credit is 1 job, with its company's name and website included. 3 credits is 1 company with its tools, topics, signals and hiring.
- A job or company the customer already got is free for 90 days, on every key they have. Only what's new to them counts.
- Jobs and companies use the same balance. A company doesn't include its jobs, and a job doesn't include its company's tools.
- When a page costs more than what's left, nothing is charged and nothing is sent.
- Every new account gets 250 credits a month. They don't carry over.
- Bought credits are one-time packs that last 12 months. The ones that end soonest are used first.

| Pack | Price | Per 1,000 credits | TheirStack, nearest pack |
|---|---:|---:|---:|
| 2,000 | $19 | $9.50 | 1,500 for $19 ($12.67) |
| 10,000 | $59 | $5.90 | $69 ($6.90) |
| 50,000 | $139 | $2.78 | $155 ($3.10) |
| 200,000 | $349 | $1.75 | $429 ($2.14) |
| More | Write to us | | $799 for 500,000 |

The packs live in `src/lib/dataPacks.ts`, which the pricing page (`/pricing`) and part 4's checkout both read. `tests/pricing.test.ts` checks them against this table.

TheirStack's prices were read from its pricing page on 22 December 2026. The bigger packs cost more than in the first draft ($99 and $199). With 285,778 live jobs, $199 would have bought two thirds of everything Ocelot has.

Packs come first because Ocelot's Stripe code already takes one-time payments. Monthly plans, which renew by themselves, can follow once people buy packs again and again.

## How it works

| Item | Detail |
|---|---|
| Accounts | A new `data_accounts` table, apart from employer companies: someone buying data usually isn't posting jobs. One owner at first, teammates later |
| Keys | Up to 5 per account. Shown once, stored only as a fingerprint (SHA-256), with a name, last use and an off switch |
| Charging | One database function, `api_take`, does it all in one step: locks the account, finds which jobs are new to it, checks the balance, uses the credits and records the jobs. Two calls at the same moment can't spend the same credit |
| Payments | `data_orders` and a function of its own, so nothing changes for paid listings. The same Stripe webhook, checked the same way: signature, amount, and each event once |
| Speed limits | Free: 2 calls a second and 500 a day. Paid: 5 a second. Every answer says how many are left. At most 4 searches at a time per account |
| Search | The fast search from migration 065, in a steady newest-first order. No promoted jobs and no companies taking turns |
| Container | `ocelot-api`: the same image as the website with 512 MB of memory, which answers only `/v1` |
| Personal details | Email addresses and phone numbers are taken out of the job text before it's sent |
| Description switch | One setting leaves the job text out for everyone, in case the lawyer advises it. Title, place, pay, dates and link stay |
| Pages | Keys, use and packs at `/data/account`. Docs with examples to copy at `/docs/api`, and an OpenAPI file at `/docs/api/openapi.json`, which lets tools set themselves up |

## The parts, in order

Each part is tested and can go live by itself.

| # | Part | Why here |
|---|---|---|
| 1 | **Dates.** Save when a job closed (`closed_at`) and the date the employer posted it (`posted_at`) | Ocelot keeps neither today, and a date that isn't saved is gone. Every day of waiting is a day of history that can't be sold |
| 2 | **Accounts, keys and credits**, with the tests that prove one account can't see or spend another's | Everything after it depends on it |
| 3 | **The calls**, in their own container, open to a few invited people for free | Real use shows what's missing before anyone pays |
| 4 | **Buying credits**, use by day, and an email when credits run low | |
| 5 | **Company data**: search companies by tool, topic and buying signal | The website already shows this data, and the API only sold jobs. TheirStack sells both from one balance |
| 6 | **Docs** at `/docs/api`, then **an invitation** to everyone on the early access list. The pricing page is built already and follows the switches in Admin | The launch |
| 7 | Later, by demand: webhooks (Ocelot calls the customer when a new job fits), a connection for AI assistants (MCP), whole datasets, monthly plans | The early access list says which ones people want |

About part 1:
- 16 of the 17 systems give a posting date (all but Pinpoint). Lever, Personio and Rippling give the day the post was made, which is usually the same day. Where there's none, `posted_at` is empty and `first_seen_at` is still there.
- The first date Ocelot saves stays, because some boards move the date to make an old job look new. A job that closed and came back gets its new date.
- A job Ocelot already had never gets a date later than the day it was first seen. The first live run showed this happens: a job seen on 2 December said it was posted on 15 December (`067_posted_by.sql`).
- Jobs already saved get their posting date the next time they're read: about a day for boards that come as one feed, and up to two weeks for boards where each job has its own page, since those pages are only reopened every two weeks.
- Jobs closed before part 1 went live have an empty closing date, because a guess would break the promise. Ocelot's records start on 20 November 2026.
- A closing date is when Ocelot noticed. Most boards are read once a day, so it can be about a day late, or later when a board couldn't be read for a while.
- The closing date stays empty when the employer didn't close the job: its board was removed from Ocelot, it moved to a country Ocelot doesn't cover, or its board couldn't be read for 30 days.
- A job that opens again loses its closing date.
- Dates live in `jobs.posted_at` and `jobs.closed_at` (`supabase/migrations/066_job_dates.sql`). Nothing on the site shows them yet.

About part 2 (`supabase/migrations/068_data_accounts.sql`):
- `/data/account` is where a customer names their account, makes and switches off keys, and sees their credits. The site's "Get API access" buttons lead there, and while sign-ups are paused (`app_settings.data_open`) only Ocelot's admins and invited people can make an account there. Someone who signs up on the way there skips the "find a job or hire" question.
- The database makes each key and returns it once. A key that's switched off stays off.
- Free credits are added the first time they're looked for each month (in UTC), so nothing has to run on the 1st.
- `api_take` pays for a page of jobs in one step, all or nothing. It only accepts jobs read from employers' boards, and leaves out suspended companies and those that asked to be left out.
- A company that asks can be left out of the API on its page in Admin. Its jobs stay on the website.
- Admin → API lists the accounts, with a button to give credits and one to suspend.
- Deleting a login deletes its data account, with any credits left. Settings says how many bought credits would be lost before someone does that.
- `tests/db/race.sh` holds one call open while a second one arrives, to prove the same credit can't be spent twice.

About part 3 (`supabase/migrations/069_data_api.sql`, `src/lib/dataApi/`, `src/app/v1/`):
- The container is `ocelot-api` (`deploy/ocelot-api/`). `deploy/add-api.sh` sets it up with one command, and gives it only the three database settings. Every other copy of the app answers `/v1` with a 404.
- Admin → API invites people by email, turns job text on or off for everyone, and shows calls per account. Invited people can make an account while `data_open` is off. Taking an invite back doesn't close an account.
- Search is `api_search`: the website's own search, newest first, with companies' own posts and left-out companies never found. `api_count` is written from the same text, so the two can't disagree.
- The jobs are read first and paid for last, so a hiccup in between costs nobody a credit.
- "Paid" for the speed limits means bought credits that haven't ended. Credits Ocelot gives don't lift the limit of 500 calls a day.
- At most 3 searches run at the same moment for all customers together, and 12 more wait their turn, because the website uses the same database.
- `removed` in a status answer means the company asked to be left out, was suspended, or the job is gone.
- The filter for phone numbers was tried on 600 real posts: it found the numbers and left pay, dates and links alone. A number written in an unusual way can still slip through.

About part 4 (`supabase/migrations/070_data_orders.sql`):
- Credits are bought at `/data/account/credits`, on Stripe's own payment page. `start_data_order` saves the order with today's price first, and `record_data_payment` adds the credits when Stripe says it was paid. A different amount adds nothing and is written to the log for someone to look at.
- Two switches decide who can buy. `app_settings.data_sales` (Admin → API → Selling credits) opens it to everyone with an account. While it's off, only Ocelot's admins can buy, so a first real purchase can be tried before customers see it. The pricing page offers packs once both `data_open` and `data_sales` are on.
- Refund from Admin → API and never from Stripe's own page, because the button takes the unused credits back first. If Stripe doesn't answer, the order waits on "refunding" and the same button tries again.
- An order stays when its account is deleted, with the account's name, because payments have to be kept for the books.
- The account page shows 30 days of use by day.
- An email goes out when under a fifth of the credits are left, and again only after new ones arrive. People can turn it off in Settings.
- `tests/e2e/packs.cjs` buys, uses and refunds packs, in full and in part, against a stand-in for Stripe. `tests/e2e/removals.cjs` takes out a job and a name.

About part 5 (`supabase/migrations/071_company_data.sql`, `src/lib/terms.ts`, `src/lib/dataApi/company.ts`):
- `src/lib/terms.ts` is the one list of what Ocelot looks for: 301 tools, 71 topics and 6 signals. Customers use the ids, so an id never changes. To add one, add a line there. The next round of board work looks for it, and it's in `/v1/lists` right away.
- Board work (`src/lib/ats/rounds.ts`) looks for each term in every live job about once a day (`src/lib/ats/terms.ts`), and saves per company: how many open jobs name it, in which areas, since when, and the newest one as proof. It runs beside the job boards and stops after 4 minutes a round, so they keep their time.
- When no live job names a tool any more, the row stays with the last day it was seen. Searches for the tool stop finding the company, and `without_tools` still counts it.
- The job filters in a company search describe one open job. Newest matching job first, with the same `next` as jobs.
- A tool doesn't count for the company that makes it: every Datadog post says Datadog.
- Jobs whose company couldn't be read are filed under the job board's own name ("Greenhouse"). Those are never found or sold as a company.
- `api_take_companies` charges 3 credits a company, in one step with the same lock as `api_take`.
- Each job answer has the tools and topics in its own text too, at no extra cost.
- `quote` is the sentence that names the tool, with emails and phone numbers taken out. It follows the same switch as the job text. A company search shows it for the first 5 terms asked for, and `GET /v1/companies/{id}` shows it for all of them.
- What it can't do: a post that says "HubSpot or similar" counts as naming HubSpot, which is why the sentence is there. Recruiting agencies name their clients' tools. Two tools joined by a slash ("Salesforce/HubSpot") are missed by the word search. "Without" means nobody saw it, which isn't proof. History starts on the day this goes live, going back to the oldest live job (20 November 2026).
- Left out on purpose: how many new jobs a company opened in the last month. Ocelot added most boards in one go, so the numbers would look like growth that didn't happen.

About part 6, the docs (`content/api-docs/`, `src/lib/apiDocs/`, `src/app/(site)/docs/api/`):

| Group | Pages |
|---|---|
| Get started | Overview, first jobs in five minutes, your key, credits |
| Basics | Paging, limits, errors, what can change, tools (OpenAPI file, Postman, AI assistants) |
| Guides | Keep a job board up to date, find companies to sell to, watch for new tools and signals, look up companies you know |
| Jobs | Search, count, get one, check status, what a job looks like |
| Companies | Search, count, get one, find by name, what a company looks like |
| Lists and account | The lists call, the credits call |
| The data | Every tool, topic and signal, every place and job word, where the data comes from and what it can't tell you |

- The words live in `content/api-docs/*.md`, one file a page. The calls, filters, fields, errors and examples live once, in `src/lib/apiDocs/spec.ts`. The pages, the OpenAPI file, the text version for AI assistants and the search box are all made from those two, so they can't disagree.
- `tests/apiDocs.test.ts` fails when the API has a filter, field, error or call the docs don't, or the other way around. The example job and company in the docs are what the real code makes from an example row.
- `tests/e2e/docs.cjs` runs every example in curl, JavaScript and Python against the real API, and checks each answer against the OpenAPI file. The scripts in the guides are files of their own (`content/api-docs/scripts/`), and the test runs those too.
- Every error now has a `docs` link to the part of the docs that explains it.
- The docs are open to everyone and in the sitemap. While `data_open` is off, they say that only invited people can make a key.
- `/data/account/start`, the testers' short guide, now sends people to the docs.
- Found while writing: `no_agencies` leaves out companies whose hiring an agency runs on Ocelot. Almost no company in the API is one, so it removes very little. The docs say so. Marking the recruiting agencies among the imported companies would make it useful.

Measured with 1 million jobs, one core and the live database's 2 GB (100 jobs a page, without the time to send them):

| Search | Time |
|---|---:|
| No words, or a page deep in the list | under 0.01 s |
| A country, an area, or posted since yesterday | 0.01 to 0.03 s |
| A tool ("salesforce") | 0.09 s |
| A word in most jobs ("experience") | 0.48 s |
| Counting: a country, a tool, a word in most jobs | 0.24 s, 0.07 s, 0.44 s |
| The website's first page while 3 of the slowest API searches run non-stop | 0.15 s (0.04 s when quiet) |
| Companies: any filter, 100 a page | 0.13 to 0.87 s |
| Counting companies | 0.40 to 0.64 s |
| Everything about 100 companies, with about 45 terms each | 0.63 s |
| The daily look for all 378 tools, topics and signals | 136 s in total, 7.5 s for the slowest |

### Before the API is sold (`072_api_launch.sql`)

- **Terms.** `/terms/api`, with its version in `src/lib/apiTerms.ts` and in the database (`data_terms_version()`). Someone ticks the box to make an account and at each purchase, and `data_agreements` keeps who agreed to which version, and when. Accounts from before the terms keep their keys, and agree before they make a new one.
- **One job.** Admin → Removals takes a job off the site and out of search. The API says `removed`, and it stays down when the job board is read again.
- **One name.** The name (or an email address or phone number) is replaced in all of that company's posts, now and each time its board is read. API customers who have one of those posts get an email that asks them to get it again for free. The email and the audit log leave the name out.
- **Part of a pack.** Admin → API → Refund unused sends back what the unused credits cost. Stripe is asked first whether that order already had its refund, so a second press can't pay twice.
- **Running cost.** $0 at Beta and $0 at Growth: it's a few small tables and an email now and then.

### Unlimited accounts, for Ocelot's own products (`078_unlimited_accounts.sql`)

Omniscient (the CRM at tryomniscient.com) reads hiring data here for its lead lists. Its account is unlimited: Admin → API → Unlimited.

- An unlimited account uses no credits, has no daily limit and can make 50 calls a second. What it uses is still counted, so Admin shows it.
- Two rules stay, even for this account. Companies that asked to be left out aren't sent, and the 3 searches at once are shared with every customer, because the website uses the same database.
- Only Ocelot's owner can press the switch. Other admins see which account is unlimited and don't get the button. The database checks it too, so the app's own server key can't change it.
- One account can be unlimited at a time. A second one is refused until the first is turned off. Each change is written to the audit log and takes effect right away.
- Who the owner is gets set once, in the database, because this repo is public. The account has to be an admin already. Until it's set, nobody has the button:

  ```sql
  update platform_admins set owner = true
  where user_id = (select id from auth.users where email = 'the owner''s email' and email_confirmed_at is not null);
  ```

- It uses three things everyone can use: `POST /v1/companies/by-website` (up to 100 websites at once), `matching_job` in a company search (`080_company_search_job.sql`), and `posted_at` on the job behind each signal.
- A search with `matching_job` took as long as one without it on 350,000 made-up jobs: 130 ms for one country and one area, and 360 ms with a word (300 ms before).
- Boards filed under "BambooHR" now move to the company they belong to, and companies with only a logo get their website looked for (`079_company_names_and_sites.sql`, `docs/job-boards.md`). Without a website, a company can't be matched.
- Adds $0 a month at Beta and $0 at Growth. It runs on the servers Ocelot already has.

## Tests

- `tests/db/boundaries.sql`: one account can't read or spend another's credits, keys or history. No browser can write credits. Each payment counts once. A repeat within 90 days is free. Two calls at once can't overspend. Old credits end.
- Unit tests for reading a request, mistakes in it, and taking out emails and phone numbers.
- A run against the real API container: search, page, run out of credits, buy with Stripe's test mode, carry on.
- Speed with 1 million jobs: 20 searches at once, with the website still answering in under a second.

## Before anyone pays

| Needed | Who | Why |
|---|---|---|
| API terms at `/terms/api`, with a box to agree to them | Built | They say what buyers may do, that the raw data can't be resold, and how refunds and tax work |
| The code and the app images made private | Both | The list of about 44,600 boards is public. The server's updater can already use a GitHub token, so this is a token and an image login on the server, tested before the switch |
| `api.joinocelot.com` in the domain settings | The owner | One record that points at the server |
| `hello@joinocelot.com` reaching a real inbox (check) | The owner | Customers will write there |
| Stripe's own steps: an ID document, a bank account, the two secrets on the server (`docs/setup.md`) | The owner | Card payments stay off at Stripe until they're done |
| Stripe, API accounts and people named in job posts on the Privacy page | Built | It said "We don't sell personal data", and a job post can name a person |
| A way to take out one job or one person's name | Built, at Admin → Removals | The terms and the Privacy page promise it |
| Refunds for part of a pack | Built, at Admin → API | The terms promise it for some cases |

Later, once real money comes in, before a big contract, or right away if a company sends a legal letter: a short call with a lawyer about selling job text and personal details inside it. Employers own the words in their posts, so full text carries more risk than titles, places, dates and links. Until then, these keep the risk down: emails and phone numbers taken out of the text, a link back to every original post, a way for companies to be left out, and the description switch.

## Running cost

It runs on the server and database Ocelot already has. The only new cost is Stripe's fee on sales. Figured with 5 paying data customers at Beta and 50 at Growth. These are guesses, since nobody has bought yet.

| | Beta (50 employers, 1,000 candidates) | Growth (500 employers, 20,000 candidates) |
|---|---:|---:|
| New container, database space, emails | $0 | $0 |
| Stripe fees: 2.9% + 30¢, plus 1.5% for cards from outside the US, half of them (check) | about $12 on $295 of sales (5 at $59) | about $269 on $6,950 of sales (50 at $139) |
| Company data: space in the same database, a few minutes of its time each day | $0 | $0 |
| Docs: pages of the website, made ahead of time | $0 | $0 |
| **Milestone 16 adds** | **about $12** | **about $269** |
| **Ocelot in total** | **about $42** | **about $594** |

A lawyer's fee is a one-time cost and isn't in here. If searches outgrow the server, a second one would be the next cost (price to check).
