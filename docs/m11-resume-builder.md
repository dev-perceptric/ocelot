# Milestone 11: Résumé builder

Goal: a candidate with no résumé, or an old one, can make a clean résumé inside Ocelot. Done when a person fills in a simple form, sees the résumé change as they type, and saves a PDF that joins their résumés like an upload, ready to pick when they apply.

Rules that hold across every part:
- The form is the candidate's alone. Only the owner can read or change it. Companies never see it; a company only gets the PDF the candidate sends with an application. `tests/db/boundaries.sql` proves it.
- No AI and no outside service. The PDF is made on our own server with a small JavaScript library, as plain text in one column, so hiring software (applicant tracking systems) can read every word.

## What it does

| Item | Detail |
|---|---|
| Where | Résumés page: "Build a résumé" beside Upload, and in the first screen when there are no résumés. Home: an "Add your résumé" card while the person has no résumé. Pages at `/app/resumes/builder` (new) and `/app/resumes/builder/[id]` |
| Sections | Contact (name, email, phone, city, up to 4 links), headline, summary, experience (job title, company, place, start and end month or "I work here now", one point per line), education, skills (typed with commas). Projects, certifications and languages are optional and only show when filled in. Every entry can be added, removed and moved up or down |
| Starting point | A new form starts from the profile: name, email, phone, city and country, headline, links and languages. Text from an uploaded résumé isn't used: reading a PDF's layout back into jobs and dates isn't reliable enough without AI |
| Live preview | Beside the form on wide screens and below it on phones and tablets (with a "See the preview" link). Drawn from the same layout as the PDF (`resumeBlocks` in `src/lib/resumeBuilder.ts`) |
| Styles | Classic (centered name, capital section titles over a thin line) and Modern (name on the left, short ink bar under each title). Page size Letter for the US and Canada, A4 elsewhere, picked from the profile's city and changeable |
| Saving | The form saves on its own a moment after typing stops ("All changes saved"). Up to 10 drafts per person |
| Save to my résumés | Makes the PDF and adds it to the person's résumés exactly like an upload: same private `resumes` bucket, same `documents` row, so job areas, the default, `pickResume`, results and the apply flow all work with it. Job areas are suggested from its text like an upload |
| Saving again | Replaces the file on the same résumé, keeping its name, job areas and results; its added date moves to today. If that résumé already went out with an application, companies keep the copy they got: Ocelot saves a new résumé and moves the job areas and default over to it |
| Download PDF | Makes the PDF from the saved form and downloads it. Nothing is stored |
| Letters | The PDF uses Lato (the brand font, OFL licence, in `assets/fonts`), with only the letters used embedded. It covers Latin scripts (Vietnamese included) and Cyrillic. When a letter can't be drawn (Chinese or Thai, for example), the person is told which ones after saving |
| Back to the builder | A résumé made here shows "Made in Ocelot" and has "Edit in builder" in its menu. Drafts that aren't in the list yet show under "In the builder" on the Résumés page |
| Deleting | Deleting a draft keeps the PDF it saved. Deleting the résumé keeps the draft. Deleting the account removes both (the row goes with the account; the files go with the person's folder) |
| Export | "Export my data" includes the drafts as `resume_builder` |

## Data

`resume_builds` (`supabase/migrations/058_resume_builder.sql`): `user_id`, `name`, `template` (classic or modern), `data` (the form as JSON, up to about 200 KB), `document_id` (the résumé it last saved) and `saved_at`. Row level security: owner only, for every action. People can write `name`, `template` and `data`; only the server sets `document_id` and `saved_at`, after it checks who is asking and uploads the PDF. The server also checks and trims everything the browser sends (`cleanResume`).

Code: the form's data, checks and layout in `src/lib/resumeBuilder.ts`; the PDF in `src/lib/resumePdf.ts` (pdf-lib with @pdf-lib/fontkit, plain Node, no browser); fonts read by `src/lib/resumeFonts.ts` and copied into the standalone build by `outputFileTracingIncludes` in `next.config.ts`; pages and actions in `src/app/app/resumes/builder/`. Tests: `tests/resumeBuilder.test.ts` (checks, layout, wrapping, and that Ocelot's own résumé reader reads the PDF) and the résumé builder block in `tests/db/boundaries.sql`.

## Running cost

| Item | Beta (50 employers, 1,000 candidates) | Growth (500 employers, 20,000 candidates) |
|---|---:|---:|
| `resume_builds` rows (a few KB each, at most 10 a person) | $0 | $0 |
| PDFs in the private bucket (20 to 60 KB each; even 5,000 saves is under 300 MB on the server's disk) | $0 | $0 |
| Making PDFs (CPU on the shared server, well under a second each; the web app's memory limit is unchanged) | $0 | $0 |
| pdf-lib and @pdf-lib/fontkit (MIT) and Lato (OFL) | $0 | $0 |
| **Milestone 11 adds** | **$0** | **$0** |

A later AI check of a résumé against a job would add token cost; price it before building.
