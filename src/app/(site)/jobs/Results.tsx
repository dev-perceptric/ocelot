import Link from "next/link";
import { PageNumbers } from "@/components/ui";
import { EMPLOYMENT, SENIORITY } from "@/lib/jobs";
import { countryName, placeName } from "@/lib/places";
import { regionName } from "@/lib/regions";
import { cardStates, countJobs, PAGE_SIZE, searchJobs, type JobWithOrg } from "@/lib/queries";
import { hiddenList, hiddenSets, pageLayer, trackedJobs } from "@/lib/myJobs";
import { HiddenList } from "./HiddenList";
import { filtersQuery, payLabel, POSTED_LABEL, readFilters, type Filters as F, type Tab } from "@/lib/search";
import { searchHref } from "@/lib/seo";
import { categoryName, industryName, roleName } from "@/lib/taxonomy";
import { currentUser } from "@/lib/supabase/server";
import { SortPicker } from "./Filters";
import { StickyFilters } from "./StickyFilters";
import { EndlessList } from "./EndlessList";
import { JobList } from "./JobList";
import { SearchBox } from "./SearchBox";
import { SaveSearch } from "./SaveSearch";
import { MineToggle } from "./MineToggle";
import { hasPrefs, matchChips, matchNotes } from "@/lib/matches";
import { myMatchPrefs, withMatches } from "@/lib/myMatches";

// Find jobs and every role and place page: the search box, the filter bar, the list and its pages.

const WHERE: Record<string, string> = { remote: "Remote", hybrid: "Hybrid", on_site: "On-site" };

// Each active filter as a removable tag.
export function chips(f: F) {
  const out: { label: string; without: Partial<F> }[] = [];
  f.where.forEach((w) => out.push({ label: WHERE[w], without: { where: f.where.filter((x) => x !== w) } }));
  if (f.country) out.push({ label: `Hiring in ${countryName(f.country)}`, without: { country: null } });
  if (f.region) out.push({ label: regionName(f.region), without: { region: null } });
  if (f.city) out.push({ label: placeName(f.city), without: { city: null } });
  if (f.role) out.push({ label: roleName(f.role), without: { role: null, category: null } });
  else if (f.category) out.push({ label: categoryName(f.category), without: { category: null } });
  if (f.industry) out.push({ label: industryName(f.industry), without: { industry: null } });
  f.level.forEach((l) => out.push({ label: SENIORITY[l], without: { level: f.level.filter((x) => x !== l) } }));
  f.type.forEach((t) => out.push({ label: EMPLOYMENT[t], without: { type: f.type.filter((x) => x !== t) } }));
  if (f.pay) out.push({ label: "Shows pay", without: { pay: false } });
  if (f.posted) out.push({ label: POSTED_LABEL[f.posted], without: { posted: null } });
  if (f.minPay) out.push({ label: payLabel(f.minPay), without: { minPay: null } });
  if (f.noAgency) out.push({ label: "Posted by companies", without: { noAgency: false } });
  return out;
}

// When a search finds nothing: the same search with one thing taken away, with how many jobs each finds. Up to three.
async function looser(f: F, active: ReturnType<typeof chips>, base?: string): Promise<{ label: string; href: string; jobs: number }[]> {
  const tries: { label: string; f: F }[] = [];
  if (f.q) tries.push({ label: active.length ? `"${f.q}" with no filters` : `All jobs`, f: active.length ? readFilters({ q: f.q }) : readFilters({}) });
  if (f.q && active.length) tries.push({ label: `${active.map((c) => c.label).join(", ")} without "${f.q}"`, f: { ...f, q: "" } });
  for (const c of active) tries.push({ label: `Without ${c.label}`, f: { ...f, ...c.without } });
  if (f.q && !f.where.includes("remote")) tries.push({ label: `Remote "${f.q}" jobs`, f: { ...readFilters({ q: f.q }), where: ["remote"] } });
  const counted = await Promise.all(tries.slice(0, 5).map(async (t) => ({ label: t.label, href: searchHref(t.f, 1, base), jobs: await countJobs(t.f) })));
  return counted.filter((t) => t.jobs > 0).sort((a, b) => b.jobs - a.jobs).slice(0, 3);
}

// base: "/app/jobs" when shown inside the job search workspace; links stay there.
// front: the job board's front page. The search box is in the hero above, and visitors get one list that keeps loading.
export async function JobResults({ filters: f, page, heading, intro, footer, base, front = false }: {
  filters: F; page: number; heading?: React.ReactNode; front?: boolean; intro?: React.ReactNode; footer?: React.ReactNode; base?: string;
}) {
  const { supabase, user } = await currentUser();
  // Signed in: the person's job matches, for "Use my profile" and the notes on each card (docs/m9-job-search.md).
  const prefs = await myMatchPrefs(supabase, user?.id);
  const input = withMatches(f, prefs);
  // Signed in: when this visit started (for "New since your last visit") and what they hid (part 2).
  const [before, hidden] = user
    ? await Promise.all([supabase.rpc("mark_jobs_seen").then((r) => (r.data as string | null) ?? null), hiddenSets(supabase)])
    : [null, { jobs: new Set<string>(), orgs: new Set<string>() }];
  const tab = user ? f.tab : "all";
  const searching = tab === "all" || tab === "new";
  const [found, allTotal, newTotal, tracked, hiddenRows, savedCount] = await Promise.all([
    searching ? searchJobs(tab === "new" && before ? { ...input, since: before } : input, page) : Promise.resolve({ jobs: [] as JobWithOrg[], total: 0 }),
    tab === "all" ? Promise.resolve(-1) : countJobs(input),
    user && before ? countJobs({ ...input, since: before }) : Promise.resolve(0),
    tab === "saved" ? trackedJobs(supabase) : Promise.resolve(null),
    tab === "hidden" ? hiddenList(supabase) : Promise.resolve(null),
    user ? supabase.from("tracker_items").select("id", { count: "exact", head: true }).not("job_id", "is", null).in("stage", ["saved", "applied", "interviewing", "offer"]).then((r) => r.count ?? 0) : Promise.resolve(0),
  ]);
  const jobs = tracked ? tracked.jobs : found.jobs.filter((j) => !hidden.jobs.has(j.id) && !hidden.orgs.has(j.org_id));
  const total = tracked ? tracked.jobs.length : found.total;
  const active = chips(f);
  const href = (g: F, n = 1) => searchHref(g, n, base);
  const [states, alternatives, layer] = await Promise.all([
    tracked ? Promise.resolve(tracked.states) : user ? cardStates(jobs.map((j) => j.id)) : Promise.resolve({}),
    searching && !jobs.length && (f.q || active.length) ? looser(f, active, base) : Promise.resolve([]),
    user ? pageLayer(supabase, jobs) : Promise.resolve({ viewed: [], outside: {} }),
  ]);
  const from = (page - 1) * PAGE_SIZE + 1, to = Math.min(page * PAGE_SIZE, total);
  const tabs: [Tab, string, number][] = [
    ["all", "All", allTotal < 0 ? found.total : allTotal], ["new", "New since your last visit", newTotal],
    ["saved", "Saved", savedCount], ["hidden", "Hidden", hidden.jobs.size + hidden.orgs.size],
  ];

  return (
    <div className={base ? "" : "mx-auto max-w-[1200px] px-5 py-10 md:px-8 md:py-12"}>
      {heading}
      {/* Keep the other filters when searching again. */}
      {front ? null : <SearchBox key={f.q} q={f.q} keep={[...new URLSearchParams(filtersQuery({ ...f, q: "" }).slice(1))]} className="mt-6" />}
      {intro}

      {/* The filters stay at the top of the screen while the list scrolls under them. */}
      <div className="sticky top-0 z-30 -mx-5 mt-4 border-b border-border bg-surface px-5 py-3 md:-mx-8 md:px-8"><StickyFilters filters={f} /></div>

      {user ? (
        <nav aria-label="Your jobs" className="mt-5 flex gap-6 overflow-x-auto border-b border-border">
          {tabs.map(([k, label, n]) => (
            <Link key={k} href={href({ ...f, tab: k })} aria-current={tab === k ? "page" : undefined} scroll={false}
              className={`-mb-px shrink-0 whitespace-nowrap border-b-[3px] py-2 text-body font-bold ${tab === k ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"}`}>
              {label} <span className="font-normal">{n.toLocaleString("en-US")}</span>
            </Link>
          ))}
        </nav>
      ) : null}
      {user && searching ? (
        <div className="mt-4">
          <MineToggle on={f.mine} setup={!hasPrefs(prefs)} href={href({ ...f, mine: !f.mine, off: [] })}
            chips={matchChips(prefs).filter((c) => !f.off.includes(c.part)).map((c) => ({ label: c.label, href: href({ ...f, off: [...f.off, c.part] }) }))} />
        </div>
      ) : null}
      {hiddenRows ? <HiddenList jobs={hiddenRows.jobs} companies={hiddenRows.companies} /> : null}
      {searching ? <div className="mt-5 flex flex-wrap items-center gap-2">
        <p className="mr-2 text-meta text-muted" role="status">
          {total === 0 ? "0 jobs" : total <= PAGE_SIZE ? `${total.toLocaleString("en-US")} ${total === 1 ? "job" : "jobs"}` : `${from.toLocaleString("en-US")}–${to.toLocaleString("en-US")} of ${total.toLocaleString("en-US")} jobs`}
        </p>
        {active.map((c) => (
          <Link key={c.label} href={href({ ...f, ...c.without })} aria-label={`Remove filter ${c.label}`}
            className="inline-flex items-center gap-1 border border-border bg-surface px-2 py-1 text-meta hover:border-ink rounded-[var(--radius-control)]">
            {c.label} <span aria-hidden>×</span>
          </Link>
        ))}
        {active.length > 1 ? <Link href={href({ ...readFilters({ q: f.q }), mine: f.mine, off: f.off })} className="text-meta underline">Clear all</Link> : null}
        <div className="ml-auto flex items-center gap-2">
          <SortPicker filters={f} />
          <SaveSearch signedIn={Boolean(user)} search={filtersQuery(f)}
            defaultName={[...(f.mine ? ["My matches"] : []), ...(f.q ? [f.q] : []), ...active.map((c) => c.label)].slice(0, 3).join(", ") || "New jobs"} />
        </div>
      </div> : null}
      {tracked ? <p className="mt-5 text-meta text-muted" role="status">{total ? `${total.toLocaleString("en-US")} live ${total === 1 ? "job" : "jobs"} in your tracker` : ""}</p> : null}
      {hiddenRows ? null : front && !user && jobs.length ? (
        <EndlessList first={jobs} states={{}} total={total} signedIn={false} panelTop="top-24 max-h-[calc(100vh-7rem)]" />
      ) : jobs.length ? (
        <JobList jobs={jobs} states={states} signedIn={Boolean(user)} panelTop="top-24 max-h-[calc(100vh-7rem)]"
          notes={hasPrefs(prefs) ? Object.fromEntries(jobs.map((j) => [j.id, matchNotes(j, prefs)])) : {}}
          viewed={layer.viewed} outside={layer.outside} hideable={Boolean(user) && searching} />
      ) : tracked ? (
        <p className="mt-4 border border-border bg-surface p-8 text-body text-muted rounded-[var(--radius-card)]">No saved jobs that are still live. Use the bookmark on any job to save it to your tracker.</p>
      ) : tab === "new" ? (
        <p className="mt-4 border border-border bg-surface p-8 text-body text-muted rounded-[var(--radius-card)]">Nothing new since your last visit{f.q || active.length || f.mine ? " for this search" : ""}. New jobs come in every hour.</p>
      ) : (
        <div className="mt-4 border border-border bg-surface p-8 rounded-[var(--radius-card)]">
          <p className="text-card font-bold">{f.q || active.length ? `No jobs match${f.q ? ` "${f.q}"` : ""}${active.length ? ` with ${active.map((c) => c.label).join(", ")}` : ""}.` : "New jobs are on the way."}</p>
          {alternatives.length ? (
            <>
              <p className="mt-2 text-body text-muted">These searches have jobs:</p>
              <ul className="mt-3 flex flex-col gap-2">
                {alternatives.map((a) => (
                  <li key={a.href}><Link href={a.href} className="text-body font-bold underline">{a.label}</Link> <span className="text-meta text-muted">{a.jobs.toLocaleString("en-US")} {a.jobs === 1 ? "job" : "jobs"}</span></li>
                ))}
              </ul>
            </>
          ) : f.q || active.length ? <p className="mt-2 text-body text-muted">Try fewer filters or other words.</p> : null}
        </div>
      )}
      {searching && !(front && !user) ? <PageNumbers page={page} total={total} size={PAGE_SIZE} href={(n) => href(f, n)} /> : null}
      {footer}
    </div>
  );
}
