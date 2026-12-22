import Link from "next/link";
import { CompanyLogo } from "@/components/ui";
import { Photo } from "@/components/home/parts";
import { hiringCompanies, type HiringCompany } from "@/lib/queries";
import { readFilters } from "@/lib/search";
import { searchHref } from "@/lib/seo";

// Under the big search box on Find jobs (no search yet): jobs by type of work, and the companies with the most jobs.
const WORK = [
  { name: "Remote", photo: "remote", f: { where: "remote" } },
  { name: "Marketing", photo: "marketing", f: { category: "marketing" } },
  { name: "Sales", photo: "sales", f: { category: "sales" } },
  { name: "Engineering", photo: "engineering", f: { category: "engineering" } },
  { name: "Design", photo: "design", f: { category: "design" } },
];

export async function QuickStart() {
  const companies = await hiringCompanies();
  return (
    <>
      <section>
        <h2 className="text-card font-bold">Browse by type of work</h2>
        <ul className="mt-3 flex gap-3 overflow-x-auto pb-1 lg:grid lg:grid-cols-5 lg:overflow-visible">
          {WORK.map((w) => (
            <li key={w.name} className="w-40 shrink-0 lg:w-auto">
              <Link href={searchHref(readFilters(w.f))} prefetch={false} className="block overflow-hidden border border-border bg-surface hover:border-ink rounded-[var(--radius-card)]">
                <Photo name={w.photo} alt="" className="aspect-[1.4] w-full object-cover" />
                <span className="block px-4 py-3 text-body font-bold">{w.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      {companies.length ? <CompanyRow companies={companies.slice(0, 8)} /> : null}
    </>
  );
}

export function CompanyRow({ companies, title = "Companies hiring" }: { companies: HiringCompany[]; title?: string }) {
  return (
    <section className="mt-6">
      <div className="flex items-end justify-between gap-4">
        <h2 className="text-card font-bold">{title}</h2>
        <Link href="/companies" className="text-meta font-bold underline">All companies</Link>
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {companies.map((c) => (
          <li key={c.slug}>
            <Link href={`/companies/${c.slug}`}
              className="flex h-full items-center gap-3 border border-border bg-surface p-3 hover:border-ink rounded-[var(--radius-card)]">
              <CompanyLogo name={c.name} src={c.logo_url} size={32} />
              <span className="min-w-0">
                <span className="block truncate text-body font-bold">{c.name}</span>
                <span className="block text-meta text-muted">{c.jobs.toLocaleString("en-US")} {c.jobs === 1 ? "job" : "jobs"}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
