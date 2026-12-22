-- When the employer posted a job, and when they closed it (docs/m16-jobs-api.md, part 1).
-- Neither can be worked out later, so they're saved as they're seen. Jobs from before this keep empty dates.
alter table public.jobs add column posted_at date, add column closed_at timestamptz;
comment on column public.jobs.posted_at is 'The day the employer posted the job, from its job board. Empty when the board doesn''t say. published_at is when Ocelot first showed it.';
comment on column public.jobs.closed_at is 'When Ocelot saw that the employer had closed the job. Empty when it was taken down for another reason: its board was removed, it moved to a place Ocelot doesn''t cover, or its 30 days ran out.';

-- The server sets both. A company closing its job saves the time, and it can't set either date itself.
create or replace function public.jobs_dates() returns trigger
language plpgsql set search_path = public as $$
declare v_member boolean := current_user in ('authenticated', 'anon');
begin
  if v_member then new.posted_at := case when tg_op = 'UPDATE' then old.posted_at end; end if;
  if new.status <> 'closed' then
    new.closed_at := null;
  elsif v_member then
    new.closed_at := case when tg_op = 'UPDATE' and old.status = 'closed' then old.closed_at else now() end;
  end if;
  return new;
end $$;
-- Triggers run by name: last, once the others have settled the status.
create trigger jobs_z_dates before insert or update on public.jobs for each row execute function public.jobs_dates();

-- Posting dates for jobs saved without one, many in one call.
create or replace function public.save_posted_dates(p_ids uuid[], p_days date[]) returns void
language sql security definer set search_path = public as $$
  update jobs j set posted_at = d.day from unnest(p_ids, p_days) as d(id, day) where j.id = d.id and j.posted_at is null
$$;
revoke execute on function public.save_posted_dates(uuid[], date[]) from public, anon, authenticated;
grant execute on function public.save_posted_dates(uuid[], date[]) to service_role;
