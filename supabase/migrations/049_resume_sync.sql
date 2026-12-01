-- Résumé sync (docs/m8-resumes-and-status.md, part 1): each résumé can be tagged with the job areas it's for, and one
-- can be the default. Ocelot uses this to pick the résumé for a job, and records which résumé went with outside
-- applications too, so each résumé shows how it did.
--
-- The tags live in their own table, readable by the owner only. A company that got a résumé can read its documents
-- row (documents_sent in 001), so nothing about how the candidate files their résumés goes on that row.

create table public.resume_prefs (
  document_id uuid primary key references public.documents(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  areas text[] not null default '{}',
  is_default boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint resume_prefs_areas check (areas <@ array['marketing', 'sales', 'customer_success', 'engineering', 'data', 'design',
    'product', 'operations', 'finance', 'people', 'legal', 'healthcare', 'education', 'other'])
);
-- One default per person.
create unique index resume_prefs_one_default on public.resume_prefs(user_id) where is_default;

alter table public.resume_prefs enable row level security;
create policy resume_prefs_own on public.resume_prefs for all using (user_id = auth.uid()) with check (
  user_id = auth.uid()
  and exists (select 1 from public.documents d where d.id = document_id and d.user_id = auth.uid() and d.deleted_at is null)
);

create or replace function public.touch_resume_prefs() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger resume_prefs_touch before update on public.resume_prefs
  for each row execute function public.touch_resume_prefs();

-- Makes one résumé the default (and no other). Runs as the person, so the row rules above apply.
create or replace function public.set_default_resume(p_doc uuid) returns void
language plpgsql set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Log in first.'; end if;
  if not exists (select 1 from documents where id = p_doc and user_id = auth.uid() and deleted_at is null) then
    raise exception 'That résumé isn''t available.';
  end if;
  update resume_prefs set is_default = false where user_id = auth.uid() and is_default and document_id <> p_doc;
  insert into resume_prefs (document_id, user_id, is_default) values (p_doc, auth.uid(), true)
  on conflict (document_id) do update set is_default = true;
end $$;
revoke execute on function public.set_default_resume(uuid) from public, anon;
grant execute on function public.set_default_resume(uuid) to authenticated;

-- "Did you apply?" can now say which résumé went with an outside application. The card moves to Applied only
-- from Saved, as before; the résumé is kept when none is given. The tracker's row rules check the résumé is the
-- person's own.
drop function public.mark_applied(uuid);
create function public.mark_applied(p_job uuid, p_resume uuid default null) returns uuid
language plpgsql set search_path = public as $$
declare v_id uuid;
begin
  v_id := save_job(p_job);
  update tracker_items set stage = case when stage = 'saved' then 'applied' else stage end,
    resume_id = coalesce(p_resume, resume_id)
  where id = v_id;
  return v_id;
end $$;
