import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Figure } from "@/components/home/Figure";
import { Name, Photo } from "@/components/home/parts";
import { jobsHref } from "@/lib/home/signals";
import { countCompanies, countJobs } from "@/lib/queries";
import { SearchBox } from "./SearchBox";

const n = (x: number) => x.toLocaleString("en-US");

// The top of the job board, before anyone has searched: the search box, a few tools to try and a way to post a job.
export async function JobsHero() {
  const [jobs, companies] = await Promise.all([countJobs({}), countCompanies()]);
  return (
    <section className="overflow-x-clip bg-brand">
      <div className="mx-auto grid max-w-[1200px] items-center gap-x-8 px-5 py-12 md:px-8 md:py-16 lg:grid-cols-[1fr_320px]">
        <div>
          <h1 className="text-display-sm font-black md:text-display lg:text-[56px] xl:text-display">Land your next <span className="whitespace-nowrap bg-ink px-[0.12em] text-surface">dream job.</span></h1>
          <p className="mt-5 max-w-[640px] font-[family-name:var(--font-editorial)] text-lede">
            {jobs && companies
              ? <>{n(jobs)} jobs from <Link href="/companies" className="underline underline-offset-4">{n(companies)} companies</Link> around the world. Search for free, then track every application in one place.</>
              : "Jobs from companies around the world. Search for free, then track every application in one place."}
          </p>
          <SearchBox className="mt-7" button="secondary" />
          <div className="mt-4 flex flex-wrap items-center gap-2 text-body">
            <span className="mr-1">Tools you know:</span>
            {["HubSpot", "Figma", "Salesforce", "Python", "SQL"].map((t) => (
              <Link key={t} href={jobsHref(t)} rel="nofollow" prefetch={false} className="inline-flex min-h-11 items-center gap-2 bg-surface px-3 font-bold hover:bg-canvas rounded-[var(--radius-control)]"><Name>{t}</Name></Link>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-x-8 gap-y-1 text-body font-bold">
            <Link href="/app" className="inline-flex min-h-11 items-center gap-2 underline-offset-4 hover:underline">Track your applications <ArrowRight size={18} aria-hidden /></Link>
            <Link href="/post-a-job" className="inline-flex min-h-11 items-center gap-2 underline-offset-4 hover:underline">Post a job <ArrowRight size={18} aria-hidden /></Link>
          </div>
        </div>
        <div className="relative hidden lg:block">
          <Photo name="apron" alt="A smiling shop owner in a denim apron" className="aspect-[1.08] w-full object-cover rounded-[16px]" first />
          <div className="absolute -bottom-20 -right-12 w-[260px]"><Figure name="doors" className="yl" /></div>
        </div>
      </div>
    </section>
  );
}
