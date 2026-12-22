# Milestone 14: Data, solutions and signals pages

Goal: each kind of hiring data has its own page with something live to try, and each kind of customer has a page that speaks to them. Done when a visitor can look up any tool, topic or company, read the sentence behind a match, and find the page for their business from the menu.

The rules in `docs/m13-data-homepage.md` hold here too: every number is live, a post "mentions" a tool, no data prices, and anything that isn't built says so and opens the early access form.

## How it works

| Item | Detail |
|---|---|
| Jobs, `/data/jobs` | How posts from 16 career page systems become one list, a real search, and a real quote |
| Tech stacks, `/data/tech-stack` | Look up a tool (`?pick=`) or a company. A tool that isn't on the list opens as a job search |
| Buying signals, `/data/buying-signals` | Look up a topic (`?pick=`), and browse 57 topics in 13 groups with their counts |
| Solutions, `/solutions` and `/solutions/[slug]` | 14 pages in 3 groups. All copy and searches are in `src/lib/solutions.ts`; tests check that every search, photo and related page exists |
| Signals, `/signals` and `/signals/[slug]` | 19 signals in 3 groups: tools, hiring and plans. Copy and searches are in `src/lib/signalPages.ts`. Each card shows a real company from a live post (`signalExamples`, kept for 6 hours), and what it may mean, never a claim about that company |
| Look of the signals pages | The home page's top (`Sheet`, two photos, two drawings), tabs over a live panel (`UseTabs` on the hub, `SignalPanel` on a signal), then numbers, steps and a first line to copy. Each group has its own card in `SignalCard`: linked logos for tools, photos for hiring, the company's own words for plans. `facesFor` picks the other photos, so nobody shows up twice in the main parts of a page |
| Signals not built | Hard-to-fill jobs, a leader who has started, slower hiring, no tool yet, past customers. `published_at` is the day Ocelot first saw a job, and records start on 20 November 2026, so the first three need a longer history. The hub lists them as planned |
| One company's tools | `companyStack` in `src/lib/home/data.ts` reads its newest 100 live posts and keeps the answer for a day. 5 or more posts is a "Strong sign", 2 to 4 a "Good sign". A company's own product is left out |
| Public routes | `/api/home/stack?company=`, `/api/home/companies?q=` and `/api/home/counts`. They return public job data only, and answer from the cache when they can |
| Topics left out | Words that take the database over 3 seconds to count (change management, lead generation, customer experience), and words that mislead (phishing is mostly a warning about fake recruiters) |
| Menus | `src/components/SiteMenu.tsx`. The numbers in the Data menu load when it first opens |
| Photos | `public/home/`, from Burst and Nappy, credited in the footer. The people in them aren't customers, so no page gives them a name or a quote |

Industry is known for about a quarter of companies, so only the staffing page filters by it. The other market pages use topics and tools.

## Running cost

These pages use the server and database Ocelot already has, and no paid service.

| | Beta (50 employers, 1,000 candidates) | Growth (500 employers, 20,000 candidates) |
|---|---:|---:|
| Added each month | $0 | $0 |
| Ocelot in total (`docs/plan.md`) | about $30 | about $325 |
