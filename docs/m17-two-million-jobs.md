# Milestone 17: Two million live jobs (plan)

Goal: 2 million open jobs, read from employers' own job boards, with the database still quick. Done when `count(*)` of live imported jobs passes 2 million, every job system in use has been read in the last 48 hours, and search still answers in the times in `docs/m15-full-job-sync.md`.

**Status, 23 December 2026: steps 1 and 2 are live. iCIMS (in step 1) still needs the server's own error. The rest is a plan.**

Two numbers to keep apart: **live jobs** (what this milestone counts) and **shown jobs**, which leave out copies of the same job. On 23 December there were 415,380 live and 342,431 shown.

## Where the jobs come from

Counted on 23 December 2026. Boards come from the public web crawl (Common Crawl), jobs from the systems' own public pages. "Sample" means a random set of boards, scaled up, so those numbers can be well off.

| Step | Adds | Total | How we know |
|---|---:|---:|---|
| Live today | | 415,000 | Counted in the database |
| 1. Let in the boards already on the list, mostly Workday | about 585,000 | 1,000,000 | Sample of 950 boards. Workday alone could be 400,000 to 670,000 |
| 2. Oracle | about 300,000 | 1,300,000 | Counted: 346,332 on 816 of 817 boards. One company has 91,454 of them, and the 10,000-job limit per board brings the count to about 260,000. Older crawls hold at least 243 more boards |
| 3. New companies on systems already read | about 70,000 | 1,370,000 | Sample: 878 Workday boards (43,000), 682 Greenhouse (18,000), 277 Ashby (5,000), 1,137 BambooHR (4,000) |
| 4. Paylocity and ADP | about 125,000 | 1,495,000 | Sample: 11,417 Paylocity boards (72,000) and 6,761 ADP boards (53,000), from seven crawls |
| 5. Gupy (Brazil) | about 30,000 | 1,525,000 | Sample: 642 boards, one crawl |
| 6. The last stretch | about 475,000 | 2,000,000 | **Not proven yet.** See below |

Steps 1 to 5 reach about 1.5 million, and somewhere from 1.3 to 1.7 million is realistic. The last stretch has to come from systems whose jobs haven't been counted:

| System | Boards found | What's missing |
|---|---:|---|
| iCIMS | 4,300 | Read by Ocelot already, but all 504 boards added so far show an error. It can't be reached from the build machine, so the server's own error is needed |
| Dayforce | 1,940 | The page opens, but the job list comes from a second call that still has to be worked out. Its robots.txt sets conditions on using the content; read them first |
| JOIN | 1,492 | The page opens, but the jobs weren't in the part that was read |
| Taleo | 255 | Big, older employers. Not tried |
| SAP SuccessFactors | unknown | Boards sit on each company's own address, so the crawl search used here doesn't find them |
| More crawls | | Each of the seven crawls added companies the others lacked. The same is likely for every system |

**Left out for now.** UKG's robots.txt closes the address its job search uses, and Paycom's boards don't show up in the crawl. Both need another way in, or permission.

## The steps

### Before anything: the database's memory
The server's database runs with 512 MB. The repo and every test use 2 GB. On 23 December it was at 100% of a processor core and 81% of its memory. Set it to 2 GB, in the running container and in `/docker/sb-ocelot/docker-compose.yml`, with `shared_buffers=512MB`. No other step goes live before this.

### 1. Let the waiting boards in
- **The line.** `due_candidates` sorted by a name that starts with the system's two letters, so Workday (`wd-`) and Workable (`wk-`) waited behind every other system, and 10,530 boards had never been checked. The systems now take turns (migration 075).
- **The first look.** `runDiscovery` had 8 minutes an hour, and each new board loaded up to 1,000 jobs before the next one got a turn, so the last run added 6. A board is now added after a look at 12 jobs, the normal sync loads the rest, and finding runs beside the sync the whole time.
- **Workday counted as one system** in `runSources`, 4 boards at a time, though each of its data centers has its own pace. Each data center now has its own turn (`src/lib/ats/lanes.ts`).
- **Workday's block (29 December 2026).** Its three biggest data centers (3,996 listed boards) turn Ocelot away with a security check, which first looked like "slow down". They're now left alone for a week at a time, and need Workday's permission or another source (`docs/job-boards.md`, "Workday's security check"). Until then, the goal of 4,000 Workday boards is out of reach.
- **iCIMS.** It's down for everyone: iCIMS took all its products offline on 17 December 2026 after a security incident, with no return date as of 28 December. Its boards keep their place and are tried every few hours (`docs/job-boards.md`, "When a system is down").
- **Restarts.** A deploy ends a run halfway, and the next one starts with the boards that have waited longest, so nothing is lost.
- Done when no board has waited more than 48 hours and Workday has more than 4,000 boards in.

Workday's jobs need one page each. The busiest data center (`wd1`) holds about 39% of the boards. At 1 page a second, its share takes several days, and longer when Workday asks Ocelot to slow down.

### Nonstop (25 December 2026)
Boards were read for 41 minutes an hour. The rest went to words, names and logos, and to waiting for the next hour. A run could also last past the hour, because a board already being read is finished first, and then the next hourly call skipped the boards.

Now one round follows another, as `docs/job-boards.md` describes. That's up to about 55 minutes of reading an hour, a third more, and no skipped hours. The pace per system (`src/lib/ats/pace.ts`) is the same, so no job board gets faster requests, only fewer breaks. The database has fewer breaks too: look at its processor and memory the first day (Admin → Overview). It adds $0 a month at Beta and at Growth, because it uses the same server.

### 2. Oracle
A reader for Oracle's public careers API: the whole list with places and dates, then one page per new job. It is the biggest single gain. Boards with more than one careers site need each site read.

**Built with 1,163 careers sites, which list about 282,000 jobs** (at most 10,000 a site). Left out: 12 test servers and 28 sites that don't say whose they are, about 39,000 listings together. Notes on how Oracle behaves: `docs/job-boards.md`, "Oracle".

### 3. New companies, every month
A script that reads the crawl's index, finds board addresses for every system Ocelot reads, and adds the ones that aren't on the list. It replaces the one-time list in migration 029.

### 4. Paylocity and ADP
Small and mid-size employers, mostly in the United States. About 13 and 8 jobs a board on average, so this adds many more companies than jobs.

**The readers are built (2 January 2027), and the list has 12,880 Paylocity boards** (`086_paylocity_boards.sql`). ADP's boards aren't on the list, so ADP adds no jobs.

- **Counted again** on 60 random boards each, from one crawl (December 2026). Paylocity: 3,341 boards with 13.6 jobs each, about 45,000. ADP: 2,086 boards with 18.7 each, about 39,000. The table above counts seven crawls, so it finds more.
- **Paylocity, counted on the final list:** 200 random boards out of the 12,880 had 8.5 jobs each, so about 109,000 jobs, and likely between 88,000 and 135,000. One in five boards was empty that day, and 4 of the 200 were gone. A few companies are far bigger (one restaurant group lists 2,229 jobs), so the real number can be higher.
- **ADP will add less than that.** It never says who the employer is, and the name was clear on 19 of 47 random boards with jobs (`docs/job-boards.md`, "ADP").
- **robots.txt:** recruiting.paylocity.com and workforcenow.adp.com have none.
- **Terms:** ADP's general site terms restrict commercial use and fast automated requests, so its boards wait for a decision. Paylocity's privacy page mentions Website Terms of Use, but the text couldn't be found, so someone should read it before the list goes live.
- **Order:** the list goes live in its own push, after the app that reads Paylocity. ADP's list waits for the decision.
- Running cost: $0 a month at Beta and at Growth. They use the same server, at most four requests a second to each system.

### 5. Room for 2 million
Raise `max_imported_jobs` from 1 million to 2 million once live jobs pass 800,000 and the server has been checked: database memory, processor, search times and free disk.

### 6. The last stretch
Sample iCIMS, Dayforce, JOIN, Taleo and SuccessFactors, then build in order of jobs per day of work. Gupy fits here too. The target is confirmed or changed at this point, with counted numbers.

## Rules for every new system
- Sample before building: at least 40 boards, with the count written here.
- Read robots.txt and the system's terms first, and leave closed addresses alone.
- Start slow, name Ocelot in the request, and slow down when asked.
- Ship the reader first and its list of boards in a later push. The server applies migrations minutes before the new app arrives, and the older app marks boards it can't read as checked.
- The same tests as today's readers: whole list read, closed only when it left the board, a failed page changes nothing.

## The server
Measured with 2 million jobs in a 2 GB database: 23 GB of disk. A nightly backup was 3 GB on 29 December, with 763,000 live jobs, so the 7 kept take about 21 GB, and an estimated 30 to 55 GB at 2 million. The server had 142 GB free of 467 GB on 29 December, shared with the other apps. Closed jobs stay, so the database keeps growing after 2 million; check free disk monthly.

## Running cost

| Item | Beta | Growth |
|---|---:|---:|
| Server, database and web crawl: the same OVH server, and the crawl is free to read | $0 | $0 |
| AI | $0 | $0 |
| **Added a month** | **$0** | **$0** |

If the shared server gets too busy, the next choice is a second server for the database. That price isn't included here.
