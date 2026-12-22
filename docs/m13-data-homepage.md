# Milestone 13: Data home page

Goal: joinocelot.com opens on what job posts can tell you about companies, and the job board moves to its own tab at `/jobs`. Done when a visitor can look up a tool, see the live jobs behind the number, and ask for early access.

Rules that hold across every part:
- Every number and example is live. Counts come from the same job search visitors use, so a number always matches the list it links to. DataGrail's post is the one fixed example, and it shows its date.
- Nothing can be bought here. The company search, API, datasets, alerts, CRM connection and AI assistant connection aren't built, the page says so, and their buttons open the early access form. No data prices are shown.
- The page says a post "mentions" a tool. A mention often means the company uses it, but it can also describe a skill, so each match shows its sentence.
- It's about companies. Nothing from applications, résumés or trackers is used.

## How it works

| Item | Detail |
|---|---|
| Home page | `src/app/(site)/page.tsx`, with its parts in `src/components/home/` and styles in `home.css` (all under `.hm`) |
| Tools, topics and signals | `src/lib/home/signals.ts`: 56 tools, 57 topics in 13 groups and 7 kinds of signals. Words with an everyday meaning (Go, React, Notion, Excel) are left out, because a word search can't tell them apart |
| Live data | `src/lib/home/data.ts`. Counts per tool, topic and job area are kept for a day, examples for an hour. `/api/home/signals?pick=` answers only for picks on the list, so visitors can't use it to run searches |
| Company count | `hiring_company_count` (063). `hiring_companies` stops at 5,000, so it can't give the total. `/companies` and the sitemap still list the 5,000 with the most jobs |
| Drawings | `src/components/home/figures/` (Hairline engine, MIT). They load when they come into view |
| Job board | `/jobs` with no filters opens on the big search box, types of work, and one list that keeps loading. Any search or filter gives the results page with page numbers, as before |
| Early access | `/early-access`, saved in `early_access` (063), one row per email. No browser can read or write the table (tests in `tests/db/boundaries.sql`). The server saves it after checking the form, at most 5 an hour per address and 200 an hour in all. Admins read it at `/admin/early-access` |
| Emails | None are sent yet. Write to people from the admin list when there's something to try |

## Running cost

It uses the server and database Ocelot already has, and no paid service.

| | Beta (50 employers, 1,000 candidates) | Growth (500 employers, 20,000 candidates) |
|---|---:|---:|
| Added each month | $0 | $0 |
| Ocelot in total (`docs/plan.md`) | about $30 | about $325 |
