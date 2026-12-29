-- iCIMS boards that were looked at while iCIMS was down get their turn back (docs/job-boards.md, "When a system is down").
--
-- iCIMS took everything offline on 17 December 2026 after a security incident. A listed board that couldn't be reached
-- counted as looked at, so it would have waited 30 days. These are due again 3 hours from now: by then the app that
-- keeps an unreachable board's place is running, and the older one can't use up their turns first.
update public.board_candidates set checked_at = now() - interval '30 days' + interval '3 hours', delayed_at = null
where provider = 'icims' and source_id is null and found_by = 'crawl' and checked_at >= '2026-12-17';
