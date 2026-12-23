-- Telling everyone with an account about an important change to the Terms before it takes effect (Section 10.2 of /terms).
-- The people who still need the email: not sent, and not waiting to be. So a second press, or one after a crash, only
-- reaches those who are left.
create function public.terms_notice_due(p_kind text, p_limit int default 500) returns table (user_id uuid, email text, total bigint)
language sql stable security definer set search_path = public as $$
  select u.id, u.email::text, count(*) over ()
  from auth.users u
  where u.email is not null and u.email_confirmed_at is not null
    and not exists (select 1 from email_log l where l.user_id = u.id and l.kind = p_kind and l.status in ('sent', 'skipped'))
    and not exists (select 1 from jobs_queue q where q.kind = 'email' and q.done_at is null and q.attempts < 5
      and q.payload->>'kind' = p_kind and q.payload->>'user_id' = u.id::text)
  order by u.id limit p_limit
$$;
revoke execute on function public.terms_notice_due(text, int) from public, anon, authenticated;
grant execute on function public.terms_notice_due(text, int) to service_role;

notify pgrst, 'reload schema';
