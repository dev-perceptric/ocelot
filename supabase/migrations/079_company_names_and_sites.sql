-- More companies with their real name and website, so a company can be matched by its address (docs/job-boards.md).

-- ---------- Websites ----------
-- What due_logos gives (024_company_logos.sql), and also companies that have a logo but no website: a logo from the job
-- board used to end the search before the website was looked for. Those only when nobody runs the company here, because
-- the website decides the "Email verified" label. No logo comes first. It has its own name, so the app that's still
-- running when this arrives doesn't mark these companies as looked at without looking for their website.
create function public.due_logos_and_sites(p_limit int default 25, p_now timestamptz default now())
returns table (org_id uuid, name text, provider text, board text)
language sql stable security definer set search_path = public as $$
  select t.id, t.name, t.provider, t.board from (
    select distinct on (o.id) o.id, o.name, s.provider, s.board, o.logo_url is null as bare
    from orgs o join job_sources s on s.org_id = o.id
    where (o.logo_checked_at is null or o.logo_checked_at < p_now - interval '30 days')
      and (o.logo_url is null or (o.website is null and not exists (select 1 from org_members m where m.org_id = o.id)))
    order by o.id, s.created_at) t
  order by t.bare desc, t.id
  limit p_limit
$$;
-- Looked at before websites were part of it.
update public.orgs o set logo_checked_at = null
  where o.logo_url is not null and o.website is null and o.logo_checked_at is not null
    and exists (select 1 from public.job_sources s where s.org_id = o.id) and not exists (select 1 from public.org_members m where m.org_id = o.id);

-- ---------- Jobs filed under "BambooHR" ----------
-- BambooHR's careers page stopped saying whose it is, so many companies' boards were filed under one company with that
-- name. The hourly run asks each board for its name (nameBoards in src/lib/ats/discover.ts) and moves it. In any order, so a few boards that
-- never answer don't hold up the rest.
create function public.unnamed_boards(p_limit int default 1000)
returns table (source_id uuid, board text)
language sql volatile security definer set search_path = public as $$
  select s.id, s.board from job_sources s join orgs o on o.id = s.org_id
  where s.provider = 'bamboohr' and lower(btrim(o.name)) = 'bamboohr' order by random() limit p_limit
$$;

-- One board and all its jobs go to another company, together. Their addresses stay the same.
create function public.move_board(p_source uuid, p_org uuid) returns int
language plpgsql security definer set search_path = public set statement_timeout = '2min' as $$
declare v_from uuid; v_n int;
begin
  select org_id into v_from from job_sources where id = p_source for update;
  if not found then raise exception 'That board wasn''t found'; end if;
  if not exists (select 1 from orgs where id = p_org and agency_id is null) then raise exception 'That company wasn''t found'; end if;
  if v_from = p_org then return 0; end if;
  update job_sources set org_id = p_org where id = p_source;
  update jobs set org_id = p_org where source_id = p_source;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

revoke execute on function public.due_logos_and_sites(int, timestamptz), public.unnamed_boards(int), public.move_board(uuid, uuid) from public, anon, authenticated;
grant execute on function public.due_logos_and_sites(int, timestamptz), public.unnamed_boards(int), public.move_board(uuid, uuid) to service_role;

notify pgrst, 'reload schema';
