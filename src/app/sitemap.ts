import type { MetadataRoute } from "next";
import { PAGES, pathOf } from "@/lib/apiDocs/pages";
import { livePosts } from "@/lib/blog";
import { SITE_URL } from "@/lib/env";
import { hiringAgencies, hiringCompanies } from "@/lib/queries";
import { AREAS } from "@/lib/seo";
import { SIGNAL_PAGES } from "@/lib/signalPages";
import { SOLUTIONS } from "@/lib/solutions";
import { companyAreas, MIN_JOBS_EXTRA, seoPages, sitemapJobs } from "@/lib/seoData";

export const dynamic = "force-dynamic";

// The sitemap in parts (search engines take at most 50,000 addresses a file): part 0 is the main pages, the role
// and place pages with enough jobs to be listed, the companies hiring and their pages by area, agencies with live jobs; parts 1 to 8 list live jobs, 40,000 each (320,000 in all). Closed jobs and
// the other copies of a job listed twice drop out on their own.
const PER_FILE = 40_000;
export const SITEMAP_PARTS = 9;

export async function generateSitemaps() {
  return Array.from({ length: SITEMAP_PARTS }, (_, id) => ({ id }));
}

export default async function sitemap({ id }: { id: Promise<string> }): Promise<MetadataRoute.Sitemap> {
  const part = Number(await id);
  if (part === 0) {
    // hiringCompanies reads past the API's 1,000-row page, up to 5,000 companies, those with the most jobs first.
    const [pages, companies, byArea, agencies] = await Promise.all([seoPages(), hiringCompanies(), companyAreas(), hiringAgencies()]);
    const areaSlug = new Map(AREAS.map((a) => [a.role ? `r:${a.role}` : `c:${a.category}`, a.slug]));
    return [
      { url: `${SITE_URL}/`, changeFrequency: "daily" },
      { url: `${SITE_URL}/jobs`, changeFrequency: "hourly" },
      ...["/data/jobs", "/data/tech-stack", "/data/buying-signals"].map((p) => ({ url: `${SITE_URL}${p}`, changeFrequency: "daily" as const })),
      ...["/solutions", ...SOLUTIONS.map((s) => `/solutions/${s.slug}`), "/signals", ...SIGNAL_PAGES.map((s) => `/signals/${s.slug}`)].map((p) => ({ url: `${SITE_URL}${p}`, changeFrequency: "monthly" as const })),
      ...PAGES.map((p) => ({ url: `${SITE_URL}${pathOf(p.slug)}`, changeFrequency: "weekly" as const })),
      { url: `${SITE_URL}/blog`, changeFrequency: "weekly" },
      ...livePosts().map((p) => ({ url: `${SITE_URL}/blog/${p.slug}`, lastModified: p.updated })),
      { url: `${SITE_URL}/early-access`, changeFrequency: "monthly" },
      { url: `${SITE_URL}/pricing`, changeFrequency: "monthly" },
      { url: `${SITE_URL}/post-a-job`, changeFrequency: "monthly" },
      { url: `${SITE_URL}/terms`, changeFrequency: "yearly" },
      { url: `${SITE_URL}/terms/api`, changeFrequency: "yearly" },
      { url: `${SITE_URL}/privacy`, changeFrequency: "yearly" },
      ...pages.map((p) => ({ url: `${SITE_URL}${p.href}`, changeFrequency: "daily" as const })),
      ...companies.map((c) => ({ url: `${SITE_URL}/companies/${c.slug}` })),
      { url: `${SITE_URL}/companies`, changeFrequency: "daily" as const },
      ...agencies.map((a) => ({ url: `${SITE_URL}/agencies/${a.slug}` })),
      ...byArea.filter((c) => c.jobs >= MIN_JOBS_EXTRA && areaSlug.has(c.area))
        .map((c) => ({ url: `${SITE_URL}/companies/${c.slug}/${areaSlug.get(c.area)}-jobs`, changeFrequency: "daily" as const })),
    ];
  }
  const jobs = (await sitemapJobs()).slice((part - 1) * PER_FILE, part * PER_FILE);
  return jobs.map((j) => ({ url: `${SITE_URL}/jobs/${j.slug}`, lastModified: j.published_at ?? undefined }));
}
