import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { activeCount, readFilters } from "@/lib/search";
import { seoPath } from "@/lib/seo";
import { JobsHero } from "../JobsHero";
import { QuickStart } from "../QuickStart";
import { JobResults } from "../Results";
import { SeoLinks } from "../SeoLinks";

export const dynamic = "force-dynamic";

type SP = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const f = readFilters(await searchParams);
  // Filtered result pages aren't indexed; only the main list is (avoids thin duplicate pages).
  return { title: "Find jobs", description: "Search open jobs from company career pages around the world for free, then track every application in one place.", alternates: { canonical: "/jobs" }, robots: f.q || activeCount(f) ? { index: false, follow: true } : undefined };
}

export default async function JobsPage({ searchParams }: { searchParams: SP }) {
  const params = await searchParams;
  const page = Math.max(1, Math.min(1000, Number(params.page) || 1));
  const f = readFilters(params);
  // A search with its own page (sales in Texas, or just "Texas" typed in the box) lives at that address.
  const clean = seoPath(f);
  if (clean) {
    const keep = new URLSearchParams();
    if (page > 1) keep.set("page", String(page));
    if (typeof params.job === "string") keep.set("job", params.job);
    permanentRedirect(keep.size ? `${clean}?${keep}` : clean);
  }
  const fresh = !activeCount(f) && !f.q;
  // The job board's front page: the big search box, jobs by type of work, then every job in one list.
  if (fresh && page === 1 && f.tab === "all" && !f.mine) {
    return (
      <>
        <JobsHero />
        <JobResults filters={f} page={1} front intro={<QuickStart />} footer={<SeoLinks />} />
      </>
    );
  }
  return <JobResults filters={f} page={page} footer={fresh ? <SeoLinks /> : null}
    heading={<h1 className="text-section-sm font-bold md:text-section">Find jobs</h1>} />;
}
