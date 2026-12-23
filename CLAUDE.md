# Ocelot

Hiring and tech data read from job posts (the home page, `docs/m13-data-homepage.md`; the paid data product isn't open yet, only early access), and a job marketplace at `/jobs` with a built-in job search workspace (joinocelot.com). Companies publish jobs. Candidates find jobs and track every application, including jobs they found elsewhere. Every kind of job, from 64 countries: job board sync takes all roles from every country on the place list, up to 1 million imported jobs (`docs/job-boards.md`, `docs/m15-full-job-sync.md`). Marketing, sales, customer success, engineering and design have detailed roles (engineering and design roles come from `guessAreaRole` in `src/lib/ats/normalize.ts`); other jobs are filed under their job area (data, product and so on).

Start with `docs/plan.md` (what to build and in what order), `deploy/README.md` (the VPS, its Supabase and the deploy; `deploy/ovh/README.md` for the move from Hostinger) and `docs/brand.md` (look and copy).

Stack: Next.js 16 and TypeScript on the shared OVH server (SYS-1 in Beauharnois, Canada, `149.56.19.140`; `ocelot-web` behind Traefik, `ocelot-jobs` for the hourly job board work with no public address, `ocelot-api` for the API at api.joinocelot.com, `ocelot-worker`; images from ghcr.io kept current by the server's autodeploy), Ocelot's own self-hosted Supabase on the same VPS (`sb-ocelot` at `db.joinocelot.com`: Postgres, GoTrue, PostgREST, Storage, Envoy), laid out like the other apps' stacks in `deploy/`, Stripe Checkout, Resend for email.

Commands: `npm run dev`, `npm run lint`, `npm run typecheck`, `npm test` (unit), `npm run test:db` (access boundary tests on a local Postgres, `DATABASE_URL`), `npm run test:sync` (job board sync on a real database; also needs Docker, not in CI), `npm run build`. CI runs all of them, then pushes the web and worker images to ghcr.io; on the VPS, `ocelot-migrate` applies new files in `supabase/migrations` from `main` and autodeploy restarts the containers.

Where things are: tables and access rules in `supabase/migrations/`, boundary tests in `tests/db/boundaries.sql`, Supabase clients in `src/lib/supabase/`, job fields and Google JobPosting data in `src/lib/jobs.ts`, shared parts in `src/components/` (`ui.tsx` for buttons, fields, tags and tables; `Select`, `Dialog` with `askConfirm`/`askText`/`tell`, `Toast`, `Menu`, `Switch`, `FileDrop`, `Tabs`; previewed at `/admin/ui`), fixed lists in `src/lib/places.ts` and `src/lib/taxonomy.ts` (mirrors of the database lists, checked by `tests/lists.test.ts`), database types in `src/lib/database.types.ts` (`npm run types`), brand tokens in `src/app/globals.css`, background work in `scripts/worker.mjs` (reads `jobs_queue`). Agencies (`docs/m7-agencies.md`): `myOrgs()` in `src/lib/org.ts` gives a person's companies (their own and their agencies' clients) and agencies; agency staff reach a client through `is_org_member`, while team changes use `is_direct_org_member`; pages in `src/app/employer/agency/` and `src/app/admin/agencies/`. Résumé builder (`docs/m11-resume-builder.md`): form data and layout in `src/lib/resumeBuilder.ts`, the PDF in `src/lib/resumePdf.ts` (pdf-lib, Lato from `assets/fonts`), pages in `src/app/app/resumes/builder/`. Email: templates in `src/lib/email/templates.ts` with samples previewed at `/admin/emails`; send only through `queueEmail` in `src/lib/email/send.ts`, never inside a page request. Emails people can turn off set `pref` and get signed unsubscribe links. Home page (`docs/m13-data-homepage.md`): live counts and examples in `src/lib/home/`, parts and drawings in `src/components/home/`, the early access form in `src/app/(site)/early-access/` and its list at `/admin/early-access`. Data and solutions pages (`docs/m14-data-pages.md`): pages in `src/app/(site)/data/`, `solutions/` and `signals/`, their copy in `src/lib/solutions.ts` and `src/lib/signalPages.ts`, lookups in `src/components/data/`, styles in `src/components/home/pages.css`, menus in `src/components/SiteMenu.tsx`. The API (`docs/m16-jobs-api.md`, in progress): accounts, keys and credits for people who buy job and company data, separate from employer companies and listing credits; the rules are database functions in `068_data_accounts.sql` (only `api_take`, 1 credit a job, and `api_take_companies`, 3 a company, spend credits) and `069_data_api.sql` (search, status, limits); company data (`071_company_data.sql`) is what live posts say about a company, from the one list of tools, topics and signals in `src/lib/terms.ts`, looked for daily by `src/lib/ats/terms.ts` in the hourly run; the API terms (`/terms/api`, version in `src/lib/apiTerms.ts` and `data_terms_version()`, changed together), part refunds and taking out one job or name (`/admin/removals`) are `072_api_launch.sql`; buying credits is `070_data_orders.sql`, `src/app/data/account/credits/` and the shared Stripe webhook; the calls are in `src/lib/dataApi/` and `src/app/v1/` (answered only by the `ocelot-api` container, `API_ONLY=1`), the pages in `src/app/data/account/`, admin at `/admin/data`. Customers build on the names in `/v1`, so add fields there and never rename or remove one. The API docs are at `/docs/api`: pages in `content/api-docs/*.md`, and the calls, filters, fields and errors in `src/lib/apiDocs/spec.ts`, which also makes the OpenAPI file and the examples. When a call changes, change `spec.ts` in the same commit and add a line to `content/api-docs/changes.md`; `tests/apiDocs.test.ts` fails when the two differ, and `tests/e2e/docs.cjs` runs every example against a real copy. Résumé check (`docs/m12-resume-check.md`): the only AI call, Claude Haiku 5.5 from the server, logic in `src/lib/resumeCheck.ts`, on only when `ANTHROPIC_API_KEY` is set.

## Rule: every build includes its running cost
- Every build plan, feature or milestone states what it adds to the monthly bill: servers plus every paid service. Give monthly totals at two stages: Beta (50 employers, 1,000 candidates) and Growth (500 employers, 20,000 candidates).
- Mark any price that couldn't be confirmed on the vendor's own page as "check".

## Rule: privacy first
- Every table has row-level security on. Employers see only applications sent to their company. Tracker items, tracker notes and tasks belong to the candidate alone and no employer query can reach them.
- Résumés live in a private bucket and are opened with short signed links.
- Never ship a change to access rules, applications, payments or job publishing without a test in `tests/db/boundaries.sql` that proves the boundary.
- The service role client (`createAdmin`) skips row level security. Use it only after the server has checked who is asking.

## Rule: honest states
- An application record exists only when a candidate submitted through Ocelot. Clicking an external Apply link never marks a job as Applied; ask the candidate.
- The employer's hiring stage and the candidate's tracker stage are separate fields and never overwrite each other.
- A job goes live only when review and payment (when needed) are both done.

## Rule: no browser pop-ups or browser dropdowns
- Never use `<select>`, `window.prompt`, `window.confirm` or `window.alert`. Use `Select` from `src/components/Select.tsx` and `askConfirm`, `askText` or `tell` from `src/components/Dialog.tsx`. `tests/ui-rules.test.ts` fails the build on these, on raw hex colors and on spinning loaders.

## Rule: one brand style
- Follow `docs/brand.md` for the app, the website and emails. Colors and sizes come from the tokens in `src/app/globals.css`, never a raw hex.
- Yellow is for the one primary action, a selected state or a short highlighted phrase. Status always has a text label.

## Warm voice for everything people read

This covers articles, blog posts, landing pages, docs, help text, emails, social posts, release notes and any other prose for readers. Buttons, labels and short UI text keep this file's copy rules, and they stay kind and respectful too.

- Write like a friendly expert helping a smart beginner. Readers should feel welcome, respected and helped, and never lectured or rushed.
- Speak to the reader as "you" and use contractions (you're, it's, don't). Use plain 9th grade words, and explain any term a beginner might not know the first time it shows up.
- Mix short and longer sentences, so the writing flows and explains why. Where another rule here asks for short sentences, mix lengths in prose instead.
- Give every tip a reason in the same or next sentence: "Put easy questions first, so people build momentum before the harder ones." Never write two or more bare commands in a row.
- Offer advice gently with "try", "it helps to", "a good rule is" or "you'll usually want". Keep firm wording for steps that truly must happen.
- Keep linking words such as "so", "that way", "for example" and "here's why". Cut stiff ones such as "Furthermore" and "Moreover".
- Keep honest hedges ("usually", "often", "in most cases") when they're true.
- Say kindly when a step is tricky or slow, and describe mistakes with care ("It's easy to...", "A common slip is..."). Never scold, mock or talk down to the reader.
- Be fair to other companies and say what they do well.
- Open with what the reader will gain. End with one helpful next step and a friendly closing line.
- Avoid "not X, Y" and "X, not Y" patterns, groups of three used for rhythm, the word "quietly", hype words (delve, unlock, leverage, seamless, robust, game-changer, supercharge), chatbot lines ("Great question", "Let's dive in"), sarcasm, "obviously", "simply", ALL CAPS and stacked exclamation points.
- Before you finish, reread the piece as a new reader would. Rewrite any line that sounds cold, bossy or scolding, and check that every fact, number, link and heading is still there.
