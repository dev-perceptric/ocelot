-- Paylocity and ADP boards (docs/m17-two-million-jobs.md, step 4; the readers are in src/lib/ats/readers.ts).
-- Their list of boards comes in a later migration: the server applies migrations a few minutes before the new app
-- arrives, and the older app would mark boards it can't read as looked at, which sets them back 30 days (as in 077).
alter table public.job_sources drop constraint job_sources_provider_check;
alter table public.job_sources add constraint job_sources_provider_check check (provider in ('greenhouse', 'lever', 'ashby', 'smartrecruiters', 'recruitee', 'workable', 'workday', 'bamboohr', 'breezy', 'rippling', 'pinpoint', 'teamtailor', 'personio', 'jobvite', 'jazzhr', 'icims', 'oracle', 'paylocity', 'adp'));
alter table public.board_candidates drop constraint board_candidates_provider_check;
alter table public.board_candidates add constraint board_candidates_provider_check check (provider in ('greenhouse', 'lever', 'ashby', 'smartrecruiters', 'recruitee', 'workable', 'workday', 'bamboohr', 'breezy', 'rippling', 'pinpoint', 'teamtailor', 'personio', 'jobvite', 'jazzhr', 'icims', 'oracle', 'paylocity', 'adp'));
