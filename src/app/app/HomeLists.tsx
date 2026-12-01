import { Bell } from "lucide-react";
import Link from "next/link";
import { CompanyLogo, Tag } from "@/components/ui";
import { withMatches } from "@/lib/myMatches";
import type { MatchPrefs } from "@/lib/matches";
import { countJobs } from "@/lib/queries";
import { filtersQuery, fromSaved } from "@/lib/search";
import type { SearchStatus } from "@/lib/searchStatus";
import type { createClient } from "@/lib/supabase/server";

const FREQ: Record<string, string> = { daily: "Daily email", weekly: "Weekly email", off: "No email" };
const n = (x: number) => x.toLocaleString("en-US");
const dayAgo = () => new Date(Date.now() - 86_400_000).toISOString();

// Home's saved searches and followed companies (docs/m9-job-search.md, part 3), each with how many jobs are new:
// for a saved search, since the person last opened it from here; for a company, since their last Find jobs visit.
export async function HomeLists({ supabase, prefs, status, seenBefore }: {
  supabase: Awaited<ReturnType<typeof createClient>>; prefs: MatchPrefs; status: SearchStatus; seenBefore: string | null;
}) {
  const [{ data: searches }, { data: follows }] = await Promise.all([
    supabase.from("saved_searches").select("id, name, query, filters, frequency, viewed_at").order("created_at").limit(6),
    supabase.from("company_follows").select("org:orgs(id, name, slug, logo_url)").order("created_at", { ascending: false }).limit(6),
  ]);
  const since = seenBefore ?? dayAgo();
  const [searchRows, companyRows] = await Promise.all([
    Promise.all((searches ?? []).map(async (s) => {
      const f = fromSaved(s.query, s.filters);
      const fresh = await countJobs({ ...withMatches(f, prefs), since: s.viewed_at });
      const q = new URLSearchParams(filtersQuery(f).slice(1));
      q.set("search", s.id);
      return { id: s.id, name: s.name, href: `/app/jobs?${q}`, fresh, freq: status === "paused" || status === "hired" ? "Alerts paused" : FREQ[s.frequency] ?? "" };
    })),
    Promise.all((follows ?? []).map((r) => r.org as unknown as { id: string; name: string; slug: string; logo_url: string | null } | null).filter(Boolean).map(async (o) => {
      const [open, fresh] = await Promise.all([countJobs({ company: o!.slug }), countJobs({ company: o!.slug, since })]);
      return { ...o!, open, fresh };
    })),
  ]);
  const card = "border border-border bg-surface rounded-[var(--radius-card)]";
  const row = "flex min-h-14 items-center gap-3 border-t border-border px-5 py-3 first:border-t-0 hover:bg-canvas";
  return (
    <div className="mt-10 grid gap-6 lg:grid-cols-2">
      <section className={card}>
        <h2 className="px-5 pt-4 text-card font-bold">Saved searches</h2>
        {searchRows.length ? (
          <ul className="mt-2">
            {searchRows.map((s) => (
              <li key={s.id}>
                <Link href={s.href} className={row}>
                  <Bell size={18} strokeWidth={1.75} aria-hidden className="shrink-0" />
                  <span className="min-w-0 flex-1"><span className="block truncate font-bold">{s.name}</span><span className="text-meta text-muted">{s.freq}</span></span>
                  {s.fresh ? <Tag tone="info">{n(s.fresh)} new</Tag> : <span className="text-meta text-muted">Up to date</span>}
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="px-5 pb-5 pt-1 text-meta text-muted">None yet. Save a search on Find jobs and its new jobs show here with a count.</p>}
      </section>
      <section className={card}>
        <h2 className="px-5 pt-4 text-card font-bold">Companies you follow</h2>
        {companyRows.length ? (
          <ul className="mt-2">
            {companyRows.map((c) => (
              <li key={c.id}>
                <Link href={`/companies/${c.slug}`} className={row}>
                  <CompanyLogo name={c.name} src={c.logo_url} size={32} />
                  <span className="min-w-0 flex-1"><span className="block truncate font-bold">{c.name}</span><span className="text-meta text-muted">{n(c.open)} open {c.open === 1 ? "job" : "jobs"}</span></span>
                  {c.fresh ? <Tag tone="info">{n(c.fresh)} new</Tag> : <span className="text-meta text-muted">No new jobs</span>}
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="px-5 pb-5 pt-1 text-meta text-muted">Follow a company from any job or company page to see its new jobs here.</p>}
      </section>
    </div>
  );
}
