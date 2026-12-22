-- Wrong company logos and websites, found by checking every live company on 22 December 2026. The logo search took the
-- newer job board systems for companies' own websites, so about 2,700 companies got a system's address and mostly its
-- logo; others got a namesake's site, a parked address or a website builder's default picture. This clears them, and
-- the hourly run looks again with the fixed search (src/lib/ats/logo.ts). Until then the company's initials show.
-- Only logos the search saved itself, on companies nobody manages here. A logo or website a company set stays.
with auto as (
  select o.id, o.slug, o.website,
    lower(substring(o.website from '^https?://(?:www\.)?([^/:?#]+)')) as host,
    regexp_replace(lower(o.name), '[^a-z0-9]', '', 'g') as name
  from public.orgs o
  where o.logo_url like '%/logos/' || o.id || '/board-logo.%'
    and o.agency_id is null
    and not exists (select 1 from public.org_members m where m.org_id = o.id)
), wrong_site as (
  -- A job board system, or a host for everyone's pages. The system's own company (Rippling at rippling.com) stays.
  select id from auto
  where host ~ '(^|\.)(greenhouse\.(io|com)|recruitee\.com|bamboohr\.com|breezy\.hr|rippling\.com|pinpointhq\.com|teamtailor\.com|personio\.(de|com)|jobvite\.com|applytojob\.com|icims\.com|careerpuck\.com|netlify\.app|notion\.site|wixsite\.com|godaddy\.com|atom\.com|mediaoptions\.com|dynadot\.com)$'
    and regexp_replace(host, '\.[a-z]+$', '') <> name
  union
  -- Someone else's website: a company with the same name, or an address for sale.
  select a.id from auto a join (values
    ('24-hour', 'https://24hour.ai'), ('6sense', 'https://6sensehq.com'), ('accesa', 'https://accesa.io'), ('accessibe', 'https://accessibe.co'),
    ('act-on', 'https://act-on.com'), ('aeropostale', 'https://blnts.com'), ('aios', 'https://aiosmedical.notion.site'), ('air', 'https://getair.ca'),
    ('algolia', 'https://algolia.ai'), ('all-temp', 'https://alltemp.app'), ('ascend', 'https://ascend.com'), ('asi', 'https://getasi.co'),
    ('assyst-inc', 'https://assyst.app'), ('attentive', 'https://getattentive.com'), ('avega', 'https://avegahq.com'), ('avela', 'https://avela.com'),
    ('avelion-group', 'https://getavelion.com'), ('aviary', 'https://getaviary.com'), ('avidly', 'https://avidly.app'), ('axle', 'https://axlehq.io'),
    ('b-stock', 'https://bstock.ai'), ('baseit', 'https://landing.baseit.io'), ('best-place', 'https://bestplace.io'),
    ('beyond-finance', 'https://beyond-finance.ai'), ('bfgroup', 'https://bfgroup.co'), ('bolo-ai', 'https://bolo.io'),
    ('boston-technology', 'https://boston.com'), ('branch', 'https://ourbranch.com'), ('built-technologies', 'https://built.com'),
    ('bund', 'https://bund.co'), ('cadence-solutions', 'https://cadencesolutions.ca'), ('cais', 'https://safe.ai'),
    ('cascade-financial-services', 'https://cascadefinancialservices.ca'), ('charles-schwab-inc', 'https://charles-schwab.co'),
    ('circus', 'https://circus.io'), ('clarity-innovations', 'https://clarity-innovations.com'), ('coalition-inc', 'https://coalition.co'),
    ('cogent-biosciences', 'https://cogent.culturehq.com'), ('condo-group', 'https://mediaoptions.com'), ('connection', 'https://connection.app'),
    ('cordance', 'https://cordance.io'), ('coriolis', 'https://coriolis.com'), ('crescent', 'https://crescentpark.com'),
    ('cue-health-inc', 'https://cuehealth.ai'), ('cycle', 'https://cycle.io'), ('daniels', 'https://danielshealth.com'),
    ('danis-construction', 'https://danis.ca'), ('defuse-labs', 'https://defuse.com'), ('dida', 'https://dida.com'), ('do-co', 'https://getdo.co'),
    ('doqtor', 'https://doqtor.io'), ('dornier-group', 'https://dornier.com'), ('driveblocks', 'https://driveblocks.com'),
    ('dropzone-ai', 'https://dropzone.careers'), ('duet', 'https://duet.app'), ('dynamix', 'https://dynamix.app'), ('ecfr', 'https://ecfr.io'),
    ('eclinical-solutions', 'https://eclinicalsolutions.co'), ('emergent-labs', 'https://emergent.com'), ('encora', 'https://encorahq.com'),
    ('endlessindustries', 'https://endlessindustries.ca'), ('entera', 'https://entera.com'), ('eplus-technology-inc', 'https://geteplus.com'),
    ('equus', 'https://getequus.com'), ('escribe', 'https://escribe.io'), ('ethos-interactive', 'https://ethosinteractive.com'),
    ('ever-ag', 'https://ever.com'), ('evercom', 'https://evercom.ai'), ('every', 'https://every.com'), ('feld-energy', 'https://feldenergy.com'),
    ('filics', 'https://filics.com'), ('fineline', 'https://getfineline.com'), ('finway', 'https://finway.app'), ('firstgas', 'https://atom.com'),
    ('flex', 'https://flex.com'), ('flexa', 'https://flexa.co'), ('flighthub', 'https://flighthub.app'), ('flowprime', 'https://flowprime.ai'),
    ('focused', 'https://getfocused.com'), ('forerunner', 'https://forerunner.com'), ('forward', 'https://getfwd.com'),
    ('freedom-technology-solutions-group', 'https://freedomsolutions.io'), ('fulcrum-global-technologies', 'https://fulcrum-global.com'),
    ('genea', 'https://filae.com'), ('get-e', 'https://gete.ai'), ('geton', 'https://geton.academy'), ('gform', 'https://gform.ca'),
    ('gong', 'https://gong.com'), ('gorjana', 'https://gorjana.ca'), ('goswift', 'https://goswifthq.com'), ('green-thumb', 'https://greenhouse.com'),
    ('greenhouse', 'https://greenhouse.ca'), ('greenlight-guru', 'https://greenlightguru.ai'), ('halcyon', 'https://mediaoptions.com'),
    ('harbor', 'https://harborhq.com'), ('harry-s', 'https://harry-s.com'), ('highdive', 'https://gethighdive.com'),
    ('home-instead', 'https://homeinstead.co'), ('hygh', 'https://gethygh.com'), ('icon', 'https://icon.com'), ('ifs', 'https://oktopost.com'),
    ('iits', 'https://iits.ca'), ('illumia-llc', 'https://illumia.io'), ('impower', 'https://impower.io'), ('inficon', 'https://infiairsystems.co'),
    ('instaff', 'https://instaff.org'), ('intuitive-health', 'https://intuitivehealth.ca'), ('iota-group', 'https://iota.co'),
    ('itd-tech', 'https://itdtech.ai'), ('kaer', 'https://kaer.com'), ('kettle', 'https://kettlehq.com'), ('kinexus-group', 'https://kinexus.ai'),
    ('kiron', 'https://getkiron.com'), ('knit', 'https://knit.io'), ('kollex', 'https://kollex.app'), ('konovo', 'https://konovo.ai'),
    ('koppla', 'https://kopplahq.com'), ('kraftwerk', 'https://getkraftwerk.com'), ('kugu', 'https://kugu.ai'), ('lantern', 'https://lantern.io'),
    ('leap', 'https://leaphealth.com'), ('leonine', 'https://leonine.io'), ('lighthouse', 'https://lighthouse.com'),
    ('lucid-software', 'https://lucid-software.com'), ('m1-finance', 'https://m1-finance.com'), ('mai-group', 'https://maigroup.app'),
    ('majority', 'https://majority.ca'), ('map', 'https://getmaps.ai'), ('marta', 'https://marta.io'), ('masdar', 'https://masdar.ca'),
    ('mayflower', 'https://mayflower.com'), ('medmark', 'https://medmark.com'), ('mehnert', 'https://domains.atom.com'),
    ('mehrsalz', 'https://mehrsalz.com'), ('membrain', 'https://getmembrain.ai'), ('microstrategy', 'https://microstrategy.co'),
    ('mobiko', 'https://mobiko.ca'), ('modern-health', 'https://modern-health.com'), ('motive', 'https://wearemotive.com'),
    ('movers-shakers', 'https://moversshakers.com'), ('mrbeast', 'https://mrbeast.app'), ('mutabor', 'https://mutabor.io'), ('myra', 'https://myra.com'),
    ('n-age', 'https://nage.ai'), ('navax', 'https://navax.io'), ('ncs', 'https://getncs.com'), ('neo-security-inc', 'https://neosecurity.co'),
    ('newflag', 'https://newflag.app'), ('nimble-robotics', 'https://nimblerobotics.com'), ('novel', 'https://novel.com'), ('nscon', 'https://nscon.co'),
    ('nuts-com', 'https://nuts.ai'), ('obsidian-security', 'https://obsidiansecurity.io'), ('on', 'https://geton.com'),
    ('one-data', 'https://onedata.ai'), ('one-productivity', 'https://oneproductivity.substack.com'), ('open', 'https://getopen.com'),
    ('openai-deployment-company', 'https://openaideploymentcompany.ai'), ('openeye', 'https://openeye.ai'),
    ('orlando-capital', 'https://orlandocapital.com'), ('otter', 'https://stunning-faun-b9a91f.netlify.app'),
    ('pacific-legal-foundation', 'https://pacificlegalfoundation.com'), ('pair', 'https://pair.ai'), ('papilio', 'https://getpapilio.com'),
    ('parallel-systems', 'https://parallelsystems.ca'), ('paychex-llc', 'https://paychex.ca'), ('peakace', 'https://peakace.app'),
    ('pebl', 'https://pebl.com'), ('periskop', 'https://periskop.ai'), ('personio', 'https://personio.ai'), ('pi-security', 'https://pi-security.com'),
    ('proact', 'https://getproact.com'), ('prophecy', 'https://getprophecy.com'), ('q-energy', 'https://qenergy.ai'), ('rebase', 'https://getrebase.io'),
    ('rise-partners', 'https://risepartners.com'), ('samson', 'https://samsonhq.com'), ('sauce-labs-inc', 'https://getsauce.com'),
    ('scotch', 'https://scotch.ai'), ('seso-inc', 'https://seso.com'), ('sezzle', 'https://sezzle.app'), ('shopmy', 'https://shopmy.app'),
    ('sisco', 'https://sisco.com'), ('skillz-inc', 'https://skillzinc.com'), ('skylight', 'https://skylight.io'),
    ('slash-digital', 'https://slash-digital.io'), ('smartasset', 'https://smartasset.app'), ('smartbroker', 'https://smartbroker.ca'),
    ('smartvillage', 'https://smartvillage.ai'), ('snorkel-ai', 'https://snorkel.com'), ('spacexsi', 'https://spacexsi.io'),
    ('spectrum-life', 'https://domains.atom.com'), ('splash-financial', 'https://splashfinancial.ca'), ('starteam', 'https://starteam.io'),
    ('storymachine', 'https://getstorymachine.com'), ('stronghouse', 'https://stronghouse.ca'), ('studysmarter', 'https://studysmarter.com'),
    ('subscribe', 'https://subscribe.ai'), ('summum', 'https://summum.com'), ('sunnyside', 'https://sunnyside.io'), ('sweep', 'https://getsweep.co'),
    ('switchboard', 'https://switchboard.ai'), ('syzygy-group', 'https://syzygy.app'), ('tandem', 'https://tandemhq.io'),
    ('tapestry', 'https://tapestry.com'), ('together-ai', 'https://together.com'), ('tozero', 'https://tozero.io'), ('tribbu', 'https://tribbu.co'),
    ('u-s-financial-technology', 'https://usfinancial.com'), ('vantis', 'https://getvantis.ai'), ('vb-group', 'https://getvb.app'),
    ('voyager-technologies-inc', 'https://getvoyager.io'), ('wargaming', 'https://wargaming.ai'), ('willful', 'https://willful.app'),
    ('wingspan', 'https://wingspan.autobirds.com'), ('world-animal-protection', 'https://worldanimalprotection.app'), ('wunder', 'https://wunder.ai')
  ) as w(slug, website) on w.slug = a.slug and w.website = a.website
), wrong_logo as (
  -- The right website, showing a default picture of WordPress or another website builder.
  select id from auto where slug in (
    'ampact', 'artemis', 'automotive-technology-experts', 'balsam-brands', 'beyond-imaging', 'bobbie', 'canal-control', 'csconsulting', 'curvionblue',
    'damar-services-inc', 'elwood-technologies', 'faceland', 'farmersd40', 'guidehealth', 'hydrogen-research-institute', 'icapital',
    'image-associates-inc', 'ishir', 'kohr-consulting', 'lawpilots', 'loxam-rental', 'monro-inc', 'natureo', 'otterbein-seniorlife', 'panoptyc',
    'phillytech-co', 'terrafirma-inc', 'thatgamecompany', 'twentyfour-industries', 'valuenet-group', 'zeta-global'
  )
)
update public.orgs o set
  logo_url = null,
  website = case when o.id in (select id from wrong_site) then null else o.website end
where o.id in (select id from wrong_site union select id from wrong_logo);

-- Every company with a job board and no logo is looked at again in the next hourly runs.
update public.orgs set logo_checked_at = null where logo_url is null;
