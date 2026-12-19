-- Résumé builder (docs/m11-resume-builder.md): a candidate fills in a form and Ocelot makes a PDF résumé from it.
-- The form's answers are the candidate's alone. Only the owner reads or writes them; companies have no policy here,
-- so they never see a draft. A company only ever gets the PDF the candidate sends with an application, through the
-- documents row and the private bucket, exactly like an uploaded résumé.
--
-- document_id points at the résumé (documents row) the builder last saved. Only the server sets it, after it
-- checks who is asking and uploads the PDF, so people can't point a draft at a file that isn't from the builder.

create table public.resume_builds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'My résumé' check (length(trim(name)) between 1 and 120),
  template text not null default 'classic' check (template in ('classic', 'modern')),
  data jsonb not null default '{}' check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 200000),
  document_id uuid references public.documents(id) on delete set null,
  saved_at timestamptz,          -- when the PDF was last made
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index resume_builds_user on public.resume_builds(user_id, updated_at desc);
create index resume_builds_document on public.resume_builds(document_id) where document_id is not null;

alter table public.resume_builds enable row level security;
create policy resume_builds_own on public.resume_builds for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- People write the form; the link to the saved PDF is the server's job.
revoke insert, update on public.resume_builds from anon, authenticated;
revoke all on public.resume_builds from anon;
grant insert (user_id, name, template, data) on public.resume_builds to authenticated;
grant update (name, template, data) on public.resume_builds to authenticated;

create trigger resume_builds_limit before insert on public.resume_builds
  for each row execute function public.limit_rows('10');

create or replace function public.touch_resume_builds() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger resume_builds_touch before update on public.resume_builds
  for each row execute function public.touch_resume_builds();
