import Link from "next/link";
import { AccountLinks } from "@/components/AccountLinks";
import { SiteMenu } from "@/components/SiteMenu";
import { Wordmark } from "@/components/ui";
import { API_START } from "@/lib/dataPacks";
import { readFilters, type Filters } from "@/lib/search";
import { seoHeading, seoPath } from "@/lib/seo";
import { GROUPS, SOLUTIONS } from "@/lib/solutions";

// White bar with the menus. It stays in view on the home, data, signals and solutions pages (home.css), because the job pages keep their own
// filter bar at the top while the list scrolls.
export function SiteHeader() {
  return (
    <header className="site-header relative z-40 border-b border-line bg-surface">
      <div className="mx-auto flex h-[68px] max-w-[1200px] items-center justify-between gap-2 px-5 md:px-8">
        <Link href="/" className="text-ink">
          <Wordmark className="text-[18px] sm:text-[20px]" />
        </Link>
        <div className="flex flex-1 items-center justify-end gap-1 text-body lg:justify-between lg:pl-4 xl:pl-8">
          <SiteMenu />
          <div className="flex items-center gap-1 whitespace-nowrap font-bold sm:gap-2 lg:max-xl:gap-1">
            <AccountLinks />
            <Link href={API_START}
              className="hidden min-h-11 items-center whitespace-nowrap bg-brand px-4 text-ink hover:bg-brand-hover rounded-[var(--radius-control)] sm:inline-flex">
              Get API access
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}

// Links to role, remote and place pages on every public page, so people and search engines find them. Each one is a
// Find jobs search with a clean address (src/lib/seo.ts).
const F = (f: Partial<Filters>) => ({ ...readFilters({}), ...f });
const FOOTER_GROUPS: { title: string; links: Filters[] }[] = [
  { title: "Jobs by role", links: [
    F({ category: "sales" }), F({ category: "marketing" }), F({ category: "customer_success" }), F({ role: "account_executive" }),
    F({ role: "sdr" }), F({ role: "account_manager" }), F({ role: "cs_manager" }), F({ role: "product_marketing" }),
  ] },
  { title: "Remote jobs", links: [
    F({ where: ["remote"] }), F({ where: ["remote"], category: "sales" }), F({ where: ["remote"], category: "marketing" }),
    F({ where: ["remote"], category: "customer_success" }), F({ where: ["remote"], role: "account_executive" }),
  ] },
  { title: "Jobs by place", links: [
    F({ country: "US" }), F({ country: "CA" }), F({ city: "new-york" }), F({ city: "san-francisco" }), F({ city: "toronto" }),
    F({ city: "austin" }), F({ city: "chicago" }), F({ city: "boston" }), F({ city: "seattle" }), F({ city: "vancouver" }),
  ] },
];

const DATA_LINKS = [["/data/jobs", "Job data"], ["/data/tech-stack", "Tech stack lookup"], ["/data/buying-signals", "Buying signals"], ["/signals", "All signals"], ["/companies", "Companies hiring"], ["/docs/api", "API docs"], ["/early-access?use=datasets", "Ask about datasets"]];

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto grid max-w-[1200px] gap-8 px-5 pt-10 sm:grid-cols-2 md:px-8 lg:grid-cols-4">
        <nav aria-label="Hiring data">
          <h2 className="text-meta font-bold text-ink">Hiring data</h2>
          <ul className="mt-3 flex flex-col gap-2 text-meta text-muted">{DATA_LINKS.map(([href, name]) => <li key={href}><Link href={href} className="hover:text-ink hover:underline">{name}</Link></li>)}</ul>
        </nav>
        {GROUPS.map((g) => (
          <nav key={g.key} aria-label={g.name}>
            <h2 className="text-meta font-bold text-ink">{g.name}</h2>
            <ul className="mt-3 flex flex-col gap-2 text-meta text-muted">
              {SOLUTIONS.filter((s) => s.group === g.key).map((s) => <li key={s.slug}><Link href={`/solutions/${s.slug}`} prefetch={false} className="hover:text-ink hover:underline">{s.name}</Link></li>)}
            </ul>
          </nav>
        ))}
      </div>
      <div className="mx-auto grid max-w-[1200px] gap-8 px-5 pt-10 sm:grid-cols-3 md:px-8">
        {FOOTER_GROUPS.map((g) => (
          <nav key={g.title} aria-label={g.title}>
            <h2 className="text-meta font-bold text-ink">{g.title}</h2>
            <ul className="mt-3 flex flex-col gap-2 text-meta text-muted">
              {g.links.map((f) => {
                const href = seoPath(f);
                return href ? <li key={href}><Link href={href} className="hover:text-ink hover:underline">{seoHeading(f)}</Link></li> : null;
              })}
            </ul>
          </nav>
        ))}
      </div>
      <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-5 py-10 text-meta text-muted md:flex-row md:items-center md:justify-between md:px-8">
        <Wordmark className="text-ink" />
        <nav className="flex flex-wrap gap-4">
          <Link href="/jobs" className="hover:text-ink">Find jobs</Link>
          <Link href="/companies" className="hover:text-ink">Companies</Link>
          <Link href="/pricing" className="hover:text-ink">Pricing</Link>
          <Link href="/blog" className="hover:text-ink">Blog</Link>
          <Link href="/post-a-job" className="hover:text-ink">Post a job</Link>
          <Link href="/early-access" className="hover:text-ink">Request a feature</Link>
          <Link href="/login" className="hover:text-ink">Log in</Link>
          <Link href="/signup" className="hover:text-ink">Sign up</Link>
          <Link href="/terms" className="hover:text-ink">Terms</Link>
          <Link href="/terms/api" className="hover:text-ink">API terms</Link>
          <Link href="/privacy" className="hover:text-ink">Privacy</Link>
        </nav>
        <p>joinocelot.com</p>
      </div>
      <p className="mx-auto max-w-[1200px] px-5 pb-10 text-meta text-muted md:px-8">
        Job posts belong to the companies that wrote them. Some photos are from <a href="https://burst.shopify.com" rel="nofollow noopener" target="_blank" className="underline">Burst</a> and{" "}
        <a href="https://nappy.co" rel="nofollow noopener" target="_blank" className="underline">Nappy</a>, and the people in them aren&apos;t Ocelot customers or staff. Logos belong to their owners, and showing one doesn&apos;t mean that company works with Ocelot.
      </p>
    </footer>
  );
}
