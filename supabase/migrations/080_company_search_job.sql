-- Company search also says which job made each company fit (docs/m16-jobs-api.md): the newest one, by its id. The rest
-- of the search stays exactly as 071_company_data.sql wrote it, so search and count still can't disagree.
do $do$
declare
  def text := pg_get_functiondef((select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'api_company_search'));
  args text; changed text;
begin
  changed := replace(def, 'matching_jobs integer)', 'matching_jobs integer, newest_job uuid)');
  changed := replace(changed, 'max(m.published_at) as at from', 'max(m.published_at) as at, (array_agg(m.id order by m.published_at desc, m.id))[1] as job from');
  changed := replace(changed, 'select j.org_id, j.n, j.at from (', 'select j.org_id, j.n, j.at, j.job from (');
  changed := replace(changed, 'select f.org_id, f.at, f.n from (', 'select f.org_id, f.at, f.n, f.job from (');
  -- One line in the answer, and two searches (with words and without) with three changes each.
  if length(changed) - length(def) <> length(', newest_job uuid') + 2 * (length(', (array_agg(m.id order by m.published_at desc, m.id))[1] as job') + length(', j.job') + length(', f.job')) then
    raise exception 'api_company_search is not what 071_company_data.sql made';
  end if;
  select pg_get_function_identity_arguments(p.oid) into args from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'api_company_search';
  execute format('drop function public.api_company_search(%s)', args);
  execute changed;
  execute format('revoke execute on function public.api_company_search(%s) from public, anon, authenticated', args);
  execute format('grant execute on function public.api_company_search(%s) to service_role', args);
end $do$;
