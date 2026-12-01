# Milestone 10: A better hiring workspace

Goal: an employer sees at a glance what needs them, how each job is doing, and moves applicants along quickly and kindly. Done when the overview lists what needs attention, jobs show views and applicants, the job form shows how the job will look and what's missing, applicants can be reviewed on a board and one by one, and candidates hear back with a real note or an interview invite.

Rules that hold across every part:
- Candidates' own data stays theirs. Employers see counts (views, applicants), never who viewed a job, and never anything from a candidate's tracker. Saves are left out of employer stats for that reason.
- Ocelot flags, the employer decides. Screening answers that don't fit are marked, never rejected on their own.
- Every new access rule has a test in `tests/db/boundaries.sql`.

## Parts

Each ships as its own pull request.

### 1. Overview and job stats

| Item | Detail |
|---|---|
| Views | `job_daily_views`: one count per job per day, with no record of who. The server adds one (`count_job_view`, service role only) when a job page or the Find jobs panel opens; crawlers and link previews are skipped (`isBot`). Members of the job's company (and its agency's staff) can read the counts |
| Job stats | `job_stats(org)`: views in all, views this week, applicants and new applicants per job, for members only |
| Needs you | On the overview, most urgent first: new applicants per job (Review), jobs sent back by review with the reason (Fix), live jobs closing within 7 days, live jobs with no pay (they don't show in pay searches) |
| Numbers | Live jobs (and how many close this week), new applicants (and the total), interviewing, and first reply: the average time from applying to the company's first stage change, over the last 30 days |
| How your jobs are doing | Views and applies for each live job as bars, with applies per 100 views once a job has 20 views |
| First steps | For a company with no jobs, and as "Finish setting up" until done: logo and about, a verified work email, a first job, a teammate. Shows free founding listings left |
| Jobs page | Tabs: Live, Drafts and review, Closed. Each job shows pay (or "No pay shown"), views, applicants with new ones, and days left, marked when 7 or fewer |

### 2. Job form preview and checklist

| Item | Detail |
|---|---|
| How it looks in search | Beside the job form, the job's card as candidates will see it in search, updated as the employer types and picks. It's a picture: nothing in it can be clicked |
| Ready to post | Five checks with the reason for each (`jobChecklist` in `src/lib/jobForm.ts`): a specific title, a role, workplace and countries, pay, and 600 characters or more about the job (200 is still the least Ocelot takes). They guide; they don't block sending |
| Where | The new job page and the edit page. On narrow screens the preview and checklist sit under the form |

### 3. Applicant board and review

| Item | Detail |
|---|---|
| Yes or no questions | Each screening question is a written answer or yes or no, optionally with the answer the company needs ("Yes or no, flag a No"). `job_questions.kind` and `wanted`. The apply form shows Yes and No; `apply_to_job` takes only yes or no for them and keeps each question's kind and wanted answer in the snapshot |
| Flags | An answer that isn't the one asked for is flagged on the board, the list and the applicant's page ("You asked for Yes"). Ocelot never turns anyone away for it |
| Board | For one job, the applicants page opens as a board: New, Reviewing, Interviewing, Offer, Hired. Drag a card, or use its menu from the keyboard. Each card shows flags, the team's average rating and when they applied. Not moving forward and Withdrawn stay in the list view |
| Résumé on the page | A PDF opens in a viewer on the applicant's page (the résumé route serves it from this site with `?inline=1`, framed from this site only). A Word résumé shows as its text. Download stays |
| Fit | Where they live, experience, languages, pay hope beside the job's pay, and yes or no answers with flags |
| Team ratings | One to five stars per teammate (`application_ratings`), with the team average. Only the company's team sees ratings |
| Not moving forward, with a note | An editable kind note (`reject_with_note`). It goes in the candidate's email (sent within the hour, so a mistake can still be undone) and shows under the update on their tracker card (`application_events.message`) |
| Next and previous | On an applicant, "3 of 12" with arrows, and J and K, move through the same job's applicants |

### 4. Interview invites

| Item | Detail |
|---|---|
| Offer times | On an applicant's page: up to three times in the sender's time zone, how long (30 to 90 minutes), an optional meeting link and a message (`send_interview_invite`). A new invite replaces one still waiting; an applicant at New or Reviewing moves to Interviewing |
| The candidate picks | An email lists the times in the candidate's own time zone. On their tracker card, "Pick a time" books one (`choose_interview_slot`): the interview goes on that card with the link and message, and the card moves to Interviewing |
| The company hears back | The team (and the agency's staff) get an email with the picked time in their own time zone. The applicant's page shows it, and the overview lists interviews in the next 24 hours under Needs you |
| Changing it | The company can take back times or cancel a booked interview (`cancel_interview_invite`), then send new times |
| Privacy | `interview_invites` is readable by the company and that candidate only, and changed only through the three functions. The company never reads the candidate's tracker or interviews |

## Running cost

| Item | Beta (50 employers, 1,000 candidates) | Growth (500 employers, 20,000 candidates) |
|---|---:|---:|
| View counts (one small row per job per day, one write per view) | $0 | $0 |
| Ratings and notes (small rows), PDF résumés streamed through the web app when viewed | $0 | $0 |
| Interview emails (one invite and one "picked" per interview; inside the Resend plan already counted in `docs/m5-billing-alerts.md`) | $0 | $0 (check the Resend total if interviews grow past a few thousand a month) |
| **Milestone 10 adds** | **$0** | **$0** |
