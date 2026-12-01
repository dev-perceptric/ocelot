# Milestone 8: Résumés and search status

Goal: the job search workspace knows which résumé fits each job and where the person's search stands. Done when Ocelot picks the right résumé for a job, records which résumé went with every application (on Ocelot or outside), shows how each résumé did, and lets the person say whether they're still looking.

Rules that hold across every part:
- Everything here is the candidate's alone. Job areas on a résumé, its results and the search status are never shown to employers, and the tests in `tests/db/boundaries.sql` prove it.
- Ocelot suggests; the person decides. A picked résumé can always be changed before it goes out.
- No AI and no outside service. Résumé text is read on our server right after upload and isn't stored.

## Parts

Each ships as its own pull request.

### 1. Résumé sync

| Item | Detail |
|---|---|
| Job areas | Each résumé can be tagged with the job areas it's for (the 14 areas in `src/lib/taxonomy.ts`). Stored in `resume_prefs`, readable by the owner only, so a company that got a résumé still can't see how the candidate files it |
| Default | One résumé can be the default (`set_default_resume`), used for jobs in areas with no tagged résumé |
| Suggested on upload | The server reads the words in the file (`src/lib/resumeText.ts`: Word files fully; PDFs through their page streams and font maps) and reads each short line like a job title with `guessCategory`. An area counts when it comes up twice and makes up a third of what was found, at most two. With no readable text, the file name decides. The person can change it |
| Picking | `pickResume` in `src/lib/resumes.ts`: tagged for the job's area, then the default, then the newest. Shown on the job page ("Résumé for this job"), used as the starting choice on the apply form, and suggested on tracker cards with none picked (an outside job's area comes from its title) |
| Outside applications | "Did you apply?" also asks which résumé went out, starting on the suggested one. `mark_applied` records it on the card. Choosing "Don't record a résumé" keeps whatever the card had |
| Results | The Résumés page shows, for each résumé, how many jobs it went to, interviews, offers and the interview rate, counted from the tracker (`resumeResults`): a card counts as sent once it reached Applied, as an interview once it reached Interviewing or has an interview on it, as an offer once it reached Offer. Stages come from the card's history, so a rejection after an interview still counts the interview. "Best results" goes to the clear leader once it went to 3 jobs |
| Freshness | A résumé added over six months ago is marked "Over 6 months old" |
| Export | "Export my data" includes the job areas |

## Running cost

| Item | Beta (50 employers, 1,000 candidates) | Growth (500 employers, 20,000 candidates) |
|---|---:|---:|
| `resume_prefs` rows (one per résumé) | $0 | $0 |
| Reading résumé text on upload (CPU on the shared server, well under a second per file) | $0 | $0 |
| **Milestone 8 adds** | **$0** | **$0** |

Reading résumés with AI later (better PDFs, levels and places) would add token cost; price it before building.
