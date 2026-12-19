# Milestone 12: Résumé check

Goal: on any open job, a signed-in candidate can press "Optimize my résumé for this job" and see how well a résumé fits, which of the job's keywords it lacks, and up to five of its own lines reworded for the job. Done when the check runs from the job page, its result can be opened again later, and it stays inside the daily and monthly limits.

Rules that hold across every part:
- Honest only. The model is told never to invent experience, skills, degrees, employers or numbers, and a suggested rewrite is kept only when its original line is really on the résumé (`parseCheck`). The dialog says so too.
- Everything here is the candidate's alone. Companies never see a check, even for a résumé they received, and the tests in `tests/db/boundaries.sql` prove it.
- The résumé text is still never stored (as in `docs/m8-resumes-and-status.md`). It is read on the server when the person asks, sent to the model, and dropped. Only the result is saved.
- The dialog tells people that the résumé and the job post go to Anthropic for the check. The Privacy page lists Anthropic as a service provider.

## How it works

| Item | Detail |
|---|---|
| Where | Job page, in the box under Apply. Shown to a signed-in person with at least one résumé, on an open job, when the server has `ANTHROPIC_API_KEY`. Without the key the button is hidden |
| Which résumé | The one `pickResume` suggests (`src/lib/resumes.ts`). The person can switch to any of their résumés in the dialog |
| The call | Server action `checkResume` (`src/app/(site)/jobs/[slug]/checkResume.ts`) checks who is asking, reads the job with their access, then `runResumeCheck` (`src/lib/resumeCheck.ts`). The browser never talks to the AI |
| Résumé text | Read from the private bucket with the person's own access and turned into text by `src/lib/resumeText.ts`. If fewer than 200 characters come out (a PDF whose text can't be read), the check stops before any call and says how to fix the file |
| Model | Claude Haiku 5.5 (`claude-haiku-5-5`), effort `medium`, through the official `@anthropic-ai/sdk`. It's the lowest-priced current Claude model and follows a strict brief well. Swap `RESUME_CHECK_MODEL` to move up to Claude Sonnet 5.5 if quality needs it (about 20 times the cost) |
| Answer shape | Structured output (`output_config.format` with a JSON schema): score 0 to 100, a short reason, keywords marked Missing or Weak, and rewrites (original, suggested, why). `parseCheck` limits counts and lengths, drops duplicates, and drops any rewrite whose original isn't on the résumé |
| Saved result | `resume_checks` (059): one row per résumé, job and job version. The job version is a hash of the title and description, so an edited job gets a fresh check. Owner can read and delete; only the server writes |
| Cache | The same résumé with the same job text returns the saved result. No call, no charge, and it doesn't count toward the daily limit |
| Limits | `app_settings.resume_check_daily_limit` (10 per person per UTC day) and `app_settings.resume_check_monthly_usd` ($100 for everyone together per calendar month). Each call is counted in `resume_check_usage` before it is made, so two tabs can't slip past the limit. A failed call is given back; a call that used tokens counts even when its answer can't be used |
| Messages | Daily limit: "You've used today's résumé checks. You can run more tomorrow." Monthly limit: "Résumé checks are paused for the rest of the month because Ocelot reached its monthly limit." Saved checks still open in both cases |
| Deleting | Deleting a résumé deletes its checks, also for a résumé a company received (which is only hidden). Deleting the account deletes the checks; its usage rows lose the person and keep the cost, so the month's total stays right |
| Export | "Export my data" includes `resume_checks` (results and usage) |
| Admin | Admin → Billing shows whether the check is on, this month's spend and the limits. Limits change in `app_settings` (`deploy/README.md`, part 8b) |
| Safety | The résumé and job post are wrapped as data, and the prompt tells the model to ignore instructions inside them. The answer can only take the schema's shape and is shown as plain text |

## Tokens per check

Haiku 5.5 counts text with a newer tokenizer, about 30% more tokens than older Claude models for the same words.

| Part | Tokens (typical) |
|---|---:|
| Instructions and answer schema | about 1,000 |
| Résumé (one to two pages) | about 2,000 |
| Job post | about 1,500 |
| **Input** | **about 4,500** |
| Thinking at effort `medium` | about 1,500 |
| Answer (score, keywords, five rewrites) | about 1,000 |
| **Output** | **about 2,500** |

At $0.10 per million input tokens and $0.50 per million output tokens (prompts up to 100K tokens; check), a typical check costs about $0.00045 + $0.00125 = **$0.0017**. The largest possible check (both texts at their cut-off of 30,000 and 16,000 characters, and the full 16,000-token output) costs about **$0.01**.

## Running cost

Usage assumptions: 30% of candidates use the check in a month, and each of them runs 8 new checks (saved results opened again are free). At Beta that's 300 people and 2,400 checks; at Growth, 6,000 people and 48,000 checks.

| Item | Beta (50 employers, 1,000 candidates) | Growth (500 employers, 20,000 candidates) |
|---|---:|---:|
| Claude Haiku 5.5 tokens, at about $0.0017 per check (check) | about $4 | about $82 |
| Monthly limit (`resume_check_monthly_usd`, default $100) | caps the bill at $100 | caps the bill at $100; raise to $150 for headroom |
| Saved results (about 2 KB each in Postgres on the shared server) | $0 | $0 |
| Reading résumé text on request (CPU on the shared server, well under a second) | $0 | $0 |
| **Milestone 12 adds** | **about $4** | **about $82** |

Worst case per person: 10 checks a day for 30 days at the typical cost is about $0.51 a month. The monthly limit bounds the total whatever happens.

Prices are from Anthropic's published Claude Haiku 5.5 rates as of December 2026 and weren't confirmed on anthropic.com/pricing for this build (check).
