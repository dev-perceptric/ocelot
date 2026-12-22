-- Two wrong logos the first run after migration 061 brought back: Delaware Park's website sends people to its page on
-- JazzHR, and IFS shares its job links through Oktopost. The search now knows both cases, and looks again.
update public.orgs o set logo_url = null, website = null, logo_checked_at = null
where (o.slug, o.website) in (select a.slug, a.website from (values
    ('delaware-park-casino-racing', 'https://delawareparkcasinoracing.applytojob.com'), ('ifs', 'https://oktopost.com')
  ) as a(slug, website))
  and o.logo_url like '%/logos/' || o.id || '/board-logo.%'
  and o.agency_id is null
  and not exists (select 1 from public.org_members m where m.org_id = o.id);
