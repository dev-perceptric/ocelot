# Milestone 18: The blog

Goal: people comparing hiring data tools or job posting sites find an honest guide on Ocelot and can take the next step from it. Done when `/blog` lists the guides, each post can be found by search engines, and a new post only needs a text file, a cover line and its pictures.

## How it works

| Item | Detail |
|---|---|
| Posts | One Markdown file in `content/blog/`. The file name is the address. Pages are made when the site is built and checked again every 5 minutes, so a post that's on `main` early appears by itself once its time comes |
| Top lines | `title`, `seo` (60 letters at most), `description` (80 to 160), `lead`, `topic` (data or hiring), `kind` (best-of, alternatives or versus), `publish` (the moment it goes live, in UTC, copied from the plan), `updated`, `alt` (what the cover shows), `related` (addresses, optional) |
| Words | The same small Markdown as the docs (`src/lib/apiDocs/markdown.ts`): headings, text, lists, tables, bold and links |
| Tools | A `### 1. Name` heading. Its logo is `public/blog/logos/<name>.webp`, 96 by 96 |
| Parts | `{{shot file \| address \| caption}}` for `public/blog/shots/<file>.webp` (1440 by 900), `{{pros}}` and `{{cons}}` above a list, `{{ours}}` under Ocelot's heading, `{{cta}}` for an extra sign-up card (each post ends with one) |
| Finder | A code block marked `pick`, with a question and what to suggest for each answer |
| FAQs | `## FAQs` with `###` questions. They fold on the page and reach search engines as FAQ data |
| Covers | Add a line to `scripts/blog-covers/covers.json` and a 128 by 128 logo to `scripts/blog-covers/logos/`, then run `node scripts/blog-covers/covers.mjs <slug>` where Playwright is installed |
| Checks | `tests/blog.test.ts`: covers, logos, pictures, links, lengths, tool counts, words we don't use, and the plan |

## The plan

`content/blog-plan.csv` has 200 posts for people close to choosing a tool, going live 3 to 5 a day from 31 December 2026 to 18 February 2027, at random times between 8 am and 8 pm in New York (`publish`, in UTC). The order favors topics where Ocelot does the job, people search for it and the search results aren't crowded. `volume` is searches a month in the US and `difficulty` is out of 100, both from DataForSEO in December 2026. An empty cell means it had no number. `ocelot` says where we belong in the list: `lead`, `middle` or `last`. `tools` is a starting list to check before writing.

A daily scheduled task writes the posts that are due next, following `docs/blog-writing.md`, and pushes them to `main`. When a post is written, add its count to the title and set `status` to `written`.

## Rules for a post

- The voice rules in `CLAUDE.md` apply. Finish with the warm tone check.
- Prices and features come from the company's own pages, read the same week. When we can't confirm one, the post says so.
- Never say we tested a product when we only read about it.
- Say when Ocelot is on the list, and list its real gaps. When it can't do the job, it goes last.
- Name the plan each feature starts on, and say "billed yearly" when it is.
- Look at each post again every 90 days, and change `updated` only when something in it changed.

## Running cost

The blog uses the server Ocelot already has, and no paid service.

| | Beta (50 employers, 1,000 candidates) | Growth (500 employers, 20,000 candidates) |
|---|---|---|
| The blog adds | $0 | $0 |
| Ocelot in total | about $30 a month | about $325 a month |
