-- Oracle's careers sites go back to the front of the line. The server applied migration 076 a few minutes before the
-- app that reads Oracle arrived, and a board search by the older app in between marks the sites it was handed as
-- checked, which sets them back 30 days. Sites already added keep their board.
update public.board_candidates set checked_at = null where provider = 'oracle' and found_by = 'crawl' and source_id is null and not skip;
