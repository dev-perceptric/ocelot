# Job board sync

Ocelot pulls jobs from companies' public job boards so Find jobs fills up without each company posting by hand. It runs by itself:

1. **Finding boards.** Two lists feed it:
   - Company names (about 1,300, mostly companies hiring in the US and Canada, plus every company that joins Ocelot), checked once a week against every board type whose address is the company's name. The board's company name must match.
   - About 58,700 boards of the kinds below (ADP has none yet), found in the public web crawl (Common Crawl; `supabase/migrations/029_more_boards.sql` and later lists, with 1,163 Oracle careers sites in `076_oracle_boards.sql` and 12,880 Paylocity boards in `086_paylocity_boards.sql`), checked once a month.

   A board with jobs that pass the filters is added under the company's name after a look at up to 12 of its jobs. The hourly sync brings in the rest. Discovery stops adding boards once the cap of imported jobs is live (`app_settings.max_imported_jobs`, 1 million since migration 065; 500,000 from migration 064, when it began to hold for new jobs on boards already added too; 300,000 from migration 057; 100,000 from migration 044, when Ocelot opened up to every role and country; 25,000 from migration 036; 9,000 before, while Ocelot shared a Supabase Free plan. It was lowered to 10,000 in November 2026 while the Hostinger VPS was near its CPU limit, and migration 038 raised it back after the move to OVH). Search stays fast at this size on the same 2 GB database: one copy of each job is picked ahead of time (`jobs.shown`), search reads a short row per shown job (`private.search_rows`), a page reads only the companies on it, and the site keeps each search for 5 minutes. Measured on 300,000 jobs with one CPU core and 2 GB: first page 0.03 s, count 0.03 s, a keyword in 2% of jobs 0.09 s, suggestions 0.09 s (all numbers in `deploy/README.md`, "Server size").
2. **Syncing boards.** Boards on the name list or added by Ocelot sync every 6 hours. Boards found in the crawl sync once a day. Each round syncs for up to 55 minutes, 24 boards at a time, and the next one follows within about a minute. The systems take turns (`src/lib/ats/lanes.ts`, `board_lane` in migration 075): at most four boards of one system at once, or two for each Workday data center and Oracle region and eight for all of that system's together. A slow system never holds up the others. A board that's cut short when its system says "slow down" goes behind the others that are due (`delayed_at`, migration 081). (In November 2026 every board synced twice a week while the Hostinger VPS was near its CPU limit; migration 038 put this back after the move to OVH.) Each imported job keeps a fingerprint of what the board said, so a sync writes only the jobs that changed, adds new ones in one batch and tops up the 30 live days in one go.

Board work runs all the time, in rounds (`src/lib/ats/rounds.ts`), on `ocelot-jobs`, a copy of the app with no public address and at most two CPU cores (`deploy/ocelot-jobs`), so it never slows the public site. The worker asks for a round every minute (`PUT /api/cron`); the answer comes at once, and a new round starts only when none is running. That way it's also back about a minute after a deploy. In a round, syncing and finding go side by side for up to 55 minutes (finding checks eight boards at a time, never-checked ones first), with the search for tools and topics and then logos beside them. About once an hour a round starts by naming BambooHR boards and ends with the shown copies and page counts, which write to the same jobs as the sync and so run alone. How boards are read without doing the same work twice: `docs/m15-full-job-sync.md`.

When the name list was built (October 2026), a test run found 398 boards and about 4,600 live US and Canadian jobs within three hourly runs. A test of 30 random crawl boards of each kind found US and Canadian jobs on a third of them, which points to roughly 40,000 to 50,000 more jobs across the crawl list (before the cap).

Admin → Job boards shows every board, its live jobs and last error, and has Sync now, Pause and Delete. "Look for a company" adds a name to the list; "Add job board" adds a board by its link. A board Ocelot deletes is never found again.

## Boards

| Board | Link to paste | Feed |
|---|---|---|
| Greenhouse | boards.greenhouse.io/company | `boards-api.greenhouse.io/v1/boards/{board}/jobs?content=true` |
| Lever | jobs.lever.co/company | `api.lever.co/v0/postings/{board}?mode=json` |
| Ashby | jobs.ashbyhq.com/company | `api.ashbyhq.com/posting-api/job-board/{board}` |
| SmartRecruiters | jobs.smartrecruiters.com/Company | `api.smartrecruiters.com/v1/companies/{board}/postings`, plus one call per job for its text |
| Recruitee | company.recruitee.com | `{board}.recruitee.com/api/offers/` |
| Workable | apply.workable.com/company | `apply.workable.com/api/v1/widget/accounts/{board}?details=true` (not yet tried on a live board: it was rate limited when this was built) |

All are public feeds made for career pages. No keys.
| Workday | company.wd5.myworkdayjobs.com/Site | `{tenant}.{wdN}.myworkdayjobs.com/wday/cxs/{tenant}/{site}/jobs` (every job, or searches for sales, marketing and customer success on a board that keeps to those), plus one call per new job |
| BambooHR | company.bamboohr.com/careers | `{board}.bamboohr.com/careers/list`, plus one call per job |
| Breezy | company.breezy.hr | `{board}.breezy.hr/json`, plus each job's page |
| Rippling | ats.rippling.com/company/jobs | `api.rippling.com/platform/api/ats/v1/board/{board}/jobs`, plus one call per job |
| Pinpoint | company.pinpointhq.com | `{board}.pinpointhq.com/postings.json` |
| Teamtailor | company.teamtailor.com/jobs | `{board}.teamtailor.com/jobs.rss` |
| Personio | company.jobs.personio.de | `{board}.jobs.personio.de/xml` |
| Jobvite | jobs.jobvite.com/company | the jobs page, plus each job's page |
| JazzHR | company.applytojob.com | the jobs page, plus each job's page |
| iCIMS | careers-company.icims.com/jobs | the search pages, plus each job's page |
| Oracle | abcd.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1 | `{server}.oraclecloud.com/hcmRestApi/resources/latest/recruitingCEJobRequisitions`, 200 jobs a call, plus one call per new job |
| Paylocity | recruiting.paylocity.com/recruiting/jobs/All/{id}/Company | the jobs page, which holds the whole list, plus each job's page |
| ADP Workforce Now | workforcenow.adp.com/mascsr/default/mdf/recruitment/recruitment.html?cid={id} | `workforcenow.adp.com/.../public/events/staffing/v1/job-requisitions`, 20 jobs a call, plus one call per new job |

Boards read through several calls (`src/lib/ats/readers.ts`) list every job but open only new ones whose title Ocelot wants, up to 500 per sync (a board with more is back an hour later), and each saved one again every two weeks. Job pages are read from the JobPosting data they carry for search engines.

### Oracle

- A board is written `server.site`, like `eeho.fa.us2.CX_1`. A company can have several careers sites with jobs in common. The list holds the fewest sites that cover them all, so adding another by hand can bring in copies.
- Oracle shows the first 10,000 jobs of a site and nothing after. The newest come first, and older ones already on Ocelot leave 30 days after they were last seen.
- Oracle's own total counts a few jobs it never lists (5 of 70 sites checked). A site still counts as read whole when at most 5 jobs, or 2%, are missing and the total stayed the same during the read.
- The company's name comes from the site's name ("Akamai Career Site" becomes "Akamai", `siteCompany` in `names.ts`). When that says only "Careers", the name on the list is used.
- Left off the list: 12 test servers (`-test`, `-dev`), which hold copies of about 26,000 real jobs, and 28 sites (about 13,000 jobs) that don't say whose they are.

### Paylocity

- A board is a long id. Its page lists every job at once (the biggest seen had 263).
- Links to a single job don't say which board it's on, so paste the link to the whole list.
- Left off the list: 61 boards that are gone, 10 that are marked "do not use" or aren't a company's page, 65 whose page never says whose they are ("Join Our Team"), and 11 that only repeat jobs from the same company's other board. Repeats were checked only between boards with the same company name.
- Pay is a line people write by hand. It comes in only when it's clearly dollars for an hour or a year ("$60K - $68K DOE"); anything else is left off.
- A company that has left Paylocity shows an error. Its board is never read as empty.

### ADP

- **No ADP boards are on the list yet, on purpose.** ADP's general site terms (adp.com/legal, read 2 January 2027) don't allow its content to be used "for commercial or public purposes", or asking for more than a person could in the same time. They don't say whether that covers employers' career pages on workforcenow.adp.com. Someone has to decide on that, or ask ADP, before boards are added. Until then the reader does nothing unless an admin adds an ADP board by hand.
- A board is written `client.careercenter`. Links often leave the career center out, and then it's `19000101_000001`, the one every company starts with.
- ADP never says whose board it is. The name is read from what the jobs say about their employer ("Acme Health is an equal opportunity employer"), and most of the jobs looked at have to agree (`companyInTexts` in `names.ts`). Without a clear name, Ocelot doesn't add the board by itself. An admin can, and picks the company.
- How well that works: of 60 random boards it hadn't been tuned on, 47 had jobs and 21 got a name. Two names were wrong ("Work With Us", "Authority") and are now refused, which leaves 19 boards with 221 of the 524 jobs. The rest were checked by reading them, not against another source, so expect a few wrong names.
- Many companies leave "Annually" on an hourly rate. Up to 50 it's read as an hour's pay, and from there to 10,000 pay is left off.
- Only Workforce Now is read. ADP's other job sites (myjobs.adp.com and recruiting.adp.com) work differently.

## Rules

- Only jobs in the board's chosen countries come in (every country on the place list by default since migration 044; the United States and Canada before), or remote jobs open to a region that covers them, like North America or worldwide. Locations are read from cities ("New York", "NYC", "SF"), state and province codes ("Austin, TX", "Toronto, ON") and names. "Remote" with no place is left out, since it could be anywhere.
- Every role comes in by default (since migration 044). Marketing, sales and customer success titles get their detailed role; other titles are filed under a job area read from the title (engineering, data and AI, design, product, operations, finance, people and HR, legal, healthcare, education, or other). A board can still keep to marketing, sales and customer success only.
- Pay comes in only in a currency on Ocelot's list (USD, CAD, EUR, GBP, AUD, INR and the Southeast Asian ones); other pay is left off.
- Imported jobs apply on the company's own site ("Did you apply?" as for any outside link). They go live without review: adding the board is the review. They stay live while they're on the board and close when they leave it; a job that comes back reopens.
- Each job keeps the day its employer posted it (`posted_at`, when the board says) and when it left the board (`closed_at`). When these stay empty and why: `docs/m16-jobs-api.md`, "About part 1".
- The company's team can close an imported job but can't edit it; changes come from the board.
- A board that fails to load changes nothing and shows its error in Admin → Job boards. An empty board where there were more than 5 live jobs is treated as a hiccup, not as every job closing.

- Discovery checks the name: a board whose company name isn't the company Ocelot looked for (the same name without words like "Inc" or "Careers", or that name plus one word) is left out. Page names like "HackerRank Careers" become "HackerRank".
- Imported jobs keep their US states and Canadian provinces, read from the location text ("Austin, TX", "Remote - Texas") and their office cities.

## When a system is down

Sometimes a whole job board system goes offline. iCIMS did on 17 December 2026, after a security incident, and its board addresses stopped leading to a server. Before this rule, each listed board that couldn't be reached counted as looked at and waited 30 days, so an outage could cost a month.

Now, when five known boards in a row on one system can't be reached (no server, no answer in 20 seconds, "out of service", or for iCIMS a page that isn't a job page), the system is left alone for 6 hours. Its boards keep their place, so they're read soon after it comes back. The wait is kept in memory, so a deploy starts it over with a few tries. One board that can't be reached on its own gets one more try before it counts as looked at, since an old address may be gone for good.

Migration 083 gave the iCIMS boards that were looked at during the outage their turn back. When iCIMS returns, it's worth checking in Admin → Job boards that jobs come in, because its pages may have changed. This adds $0 a month at Beta and at Growth.

## Workday's security check

Workday's three biggest data centers (`wd1`, `wd3` and `wd5`, 3,996 listed boards) are behind Cloudflare, a security service, and it blocks Ocelot. The answer is a "Security Check" page that only a browser gets past. It comes with code 429, which usually means "slow down", so until 29 December 2026 it was read that way, and a slower pace couldn't help. In a test that day, Node (what Ocelot uses) was turned away at all three while `wd12` answered normally.

Ocelot now knows the page by its `cf-mitigated: challenge` header. When three companies in a row on one system or data center answer with it, that lane is saved in `blocked_lanes` (migration 082) and left alone for a week. Its boards keep their place, and the next try shows whether it has opened up. Admin → Job boards shows what's blocked and how many boards wait. Jobs already imported from a blocked lane aren't checked again, so they close when their 30 days end.

Ocelot doesn't disguise its requests to get past the check. These boards can come in with Workday's permission, a place in Cloudflare's verified bots program, or a licensed data provider.

## Workday's pace

These rules were added just before the security check was found. They still hold for the data centers that answer, and for the other three if they open up:

- A new board is looked at through the first page of its list and up to 12 jobs, about 13 requests. It used to read the whole list first, which can take 500 requests on a big board, and started over each time it was cut short.
- Those three data centers get one request a second at most, and the others four.
- When Workday keeps saying "slow down", its data center is left alone for longer each time, up to 2 hours (15 minutes for other systems).

Both changes add $0 a month at Beta and at Growth, because it uses the same server.

## BambooHR names

BambooHR's careers page doesn't say whose it is, so boards used to be filed under "BambooHR". The name comes from `{board}.bamboohr.com/careers/company-info`. About once an hour, a round starts by moving up to 1,000 boards that are still filed there, with all their jobs, to the right company (`nameBoards` in `src/lib/ats/discover.ts`, at most 5 minutes). It goes before the sync, so a board never moves while its jobs are being saved.

## Logos

- Each round, beside sync and discovery, looks for logos for every company that has a job board and no logo (up to 1,000, for at most 8 minutes) (`due_logos`, migration 024). A company is looked at again after 30 days if nothing was found.
- Logos are tried in this order until one is found:
  1. The company's website, known from where its jobs link to (a careers page on its own site), where its board sends people, the site its board links to, the site its own job posts name (a link or an email address), or a website in its name ("Honeycomb.io"). The logo is the site's phone icon, drawn (SVG) icon or largest icon, then the icons Google and DuckDuckGo keep for it. A site that turns robots away still gets those.
  2. The logo the company uploaded to its job board (Greenhouse, Lever, Ashby, JazzHR, Personio, Breezy, Pinpoint). "Your logo here" placeholders are skipped.
  3. A guess at its website (<name>.com, .io, .ai, .co, .app, .ca, .org, also without words like "Labs" or "AI") whose page title names the company. Many companies share a name, so the site also has to link to the company's job board or share telling words with its job posts: 1 for <the whole name>.com, 4 for any other guess (`siteFits`; words any company uses are in `commonWords.ts`). With too little text to compare, only <the whole name>.com is taken.
  4. <name>.com when that site turns robots away: the icon Google keeps for it.
- A wrong logo is worse than none, because the company's initials show instead. These are never taken for a company's website: the job board systems themselves (`ATS_HOSTS` in `site.ts`; a test checks that every system Ocelot reads is on it), addresses that are parked or for sale, and website hosts' own addresses. The default pictures of WordPress and domain name shops are refused (`PLACEHOLDERS` in `logo.ts`).
- Until 22 December 2026 the newer job board systems weren't on that list, so about 2,700 companies had a system's address as their website and mostly its logo. Migration 061 clears those, and the hourly run looks again.
- Pictures are PNG, JPEG, WebP or SVG. An SVG is kept only when it has no scripts, events, embedded pages or outside links. An .ico gives its largest PNG.
- Logos show in their own shape (as tall as the spot, as wide as they are), with no frame. Tracker cards show the logo when the company is on Ocelot.
- Only https addresses with real public names are opened, each redirect is checked, and pages are cut at 2 MB and images refused over 1 MB.
- Companies with a logo and no website are looked at too, once nobody is waiting for a logo, because customers of the API match companies by their website. Until 23 December 2026 a logo from the job board ended the search. Companies that someone runs on Ocelot are left alone, since the website decides their "Email verified" label (`079_company_names_and_sites.sql`).
- A company that set its own logo or website keeps it. A live check on the 42 live companies that had no logo found 41, all right; the one left is a wrongly imported board.

## Running cost

| Item | Beta | Growth |
|---|---:|---:|
| Feeds: public, free | $0 | $0 |
| Sync and discovery: `ocelot-jobs` (VPS, already paid), all the time | $0 | $0 |
| Logos: public pages and icons, looked up in the same rounds | $0 | $0 |
| `ocelot-jobs` memory, up to 1 GB on the VPS | $0 | $0 |
| Database: up to 1 million imported jobs (about 11 GB on disk) in Ocelot's own Postgres on the VPS (2 GB memory limit, already paid) | $0 | $0 |
| Logos: about 10 KB each in Supabase Storage (under 20 MB for 2,000 companies, inside the plan's 100 GB) | $0 | $0 |
| **Adds** | **$0** | **$0** |
