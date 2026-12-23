import Link from "next/link";
import { Button, Empty, inputClass, Table, Tag, Td, Th } from "@/components/ui";
import { requireAdmin } from "@/lib/admin";
import { JOB_STATUS } from "@/lib/jobStatus";
import { createAdmin } from "@/lib/supabase/server";
import { HideName, PutBackJob, RemoveJob, ShowName } from "../AdminButtons";
import { day } from "../format";

export const dynamic = "force-dynamic";
const MOST = 200;
type Named = { id: string; name: string };

// For when a person or a company asks us to take something out (the Privacy page and the API terms promise it). Works on
// jobs read from job boards. The rules, and what keeps them out when a board is read again, are in 072_api_launch.sql.
export default async function Removals({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const q = ((await searchParams).q ?? "").replaceAll("\u0000", "").trim().slice(0, 300);
  const db = createAdmin();
  const slug = /\/jobs\/([a-z0-9-]+)/.exec(q)?.[1], id = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(q) ? q : null;
  const byLink = Boolean(slug || id);
  const [{ data: jobs, error: e1 }, { data: names, error: e2 }, { data: job, error: e3 }, { data: found, error: e4 }] = await Promise.all([
    db.from("removed_jobs").select("job_id, note, created_at, job:jobs(title, org:orgs(id, name))").order("created_at", { ascending: false }).limit(MOST),
    db.from("hidden_names").select("id, name, note, created_at, org:orgs(id, name)").order("created_at", { ascending: false }).limit(MOST),
    byLink ? db.from("jobs").select("id, title, slug, status, source, org:orgs(id, name)").eq(slug ? "slug" : "id", (slug ?? id)!).maybeSingle() : { data: null, error: null },
    q && !byLink ? db.rpc("find_name", { p_text: q }) : { data: null, error: null },
  ]);
  const failed = e1 ?? e2 ?? e3 ?? e4;
  if (failed) throw failed;
  const org = job?.org as unknown as Named | null | undefined;

  return (
    <div className="flex flex-col gap-10">
      <section>
        <h1 className="text-title font-bold">Removals</h1>
        <p className="mt-2 max-w-[640px] text-body text-muted">Take one job or one person&apos;s name off the website and out of the API. It stays out when the job board is read again. To leave out a whole company, open its page in Admin.</p>
        <form className="mt-6 flex max-w-[640px] gap-3" role="search">
          <label htmlFor="q" className="sr-only">Job link or name</label>
          <input id="q" name="q" defaultValue={q} placeholder="Job link, or a person's name" className={inputClass} />
          <Button type="submit" variant="outline">Search</Button>
        </form>
        {job && org ? (
          <div className="mt-6 flex max-w-[860px] flex-wrap items-center justify-between gap-4 border border-border bg-surface p-5 rounded-[var(--radius-card)]">
            <div className="min-w-0">
              <p className="text-body font-bold"><Link href={`/admin/review/${job.id}`} className="underline">{job.title}</Link> <Tag tone={JOB_STATUS[job.status]?.tone}>{JOB_STATUS[job.status]?.label ?? job.status}</Tag></p>
              <Link href={`/admin/companies/${org.id}`} className="text-meta text-muted underline">{org.name}</Link>
              {job.source === "employer" ? <p className="mt-1 max-w-[560px] text-meta">The company wrote this one on Ocelot, so it can change or close it. The API doesn&apos;t send it. Ask the company first, and suspend it on its page if it doesn&apos;t help.</p> : null}
            </div>
            {job.source === "employer" ? null : (
              <div className="flex flex-wrap gap-2">
                <HideName orgId={org.id} company={org.name} />
                {["published", "closed", "expired"].includes(job.status) ? <RemoveJob id={job.id} title={job.title} /> : null}
              </div>
            )}
          </div>
        ) : byLink ? <p className="mt-6 text-body">No job has that link. Check that it&apos;s a joinocelot.com/jobs link.</p> : null}
        {found ? found.length ? (
          <div className="mt-6">
            <Table label="Companies whose posts say it">
              <thead><tr><Th>Company</Th><Th>Live posts</Th><Th>Newest</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
              <tbody>
                {found.map((f) => (
                  <tr key={f.org_id}>
                    <Td><Link href={`/admin/companies/${f.org_id}`} className="font-bold underline">{f.company}</Link></Td>
                    <Td>{f.jobs.toLocaleString("en-US")}</Td>
                    <Td><Link href={`/jobs/${f.slug}`} className="underline">{f.title}</Link></Td>
                    <Td className="text-right"><HideName orgId={f.org_id} company={f.company} name={q} /></Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <p className="mt-3 max-w-[640px] text-meta text-muted">Two people can share a name, so open a post first to check that it&apos;s the right person. {found.length === 50 ? "These are the 50 companies with the most posts. " : ""}Closed posts aren&apos;t in this list, but the name is taken out of those too.</p>
          </div>
        ) : <p className="mt-6 max-w-[640px] text-body">No live post says that. For a closed one, paste the job&apos;s link.</p> : null}
      </section>

      <section aria-labelledby="jobs-out">
        <h2 id="jobs-out" className="mb-3 text-card font-bold">Jobs taken out</h2>
        {jobs?.length ? (
          <Table label="Jobs taken out">
            <thead><tr><Th>Job</Th><Th>Note</Th><Th>Date</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
            <tbody>
              {jobs.map((r) => {
                const j = r.job as unknown as { title: string; org: Named };
                return (
                  <tr key={r.job_id}>
                    <Td><Link href={`/admin/review/${r.job_id}`} className="font-bold underline">{j.title}</Link><span className="block text-meta text-muted">{j.org.name}</span></Td>
                    <Td>{r.note}</Td>
                    <Td className="whitespace-nowrap text-meta">{day(r.created_at)}</Td>
                    <Td className="text-right"><PutBackJob id={r.job_id} title={j.title} /></Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        ) : <Empty title="No jobs taken out" line="They're listed here, so you can put one back." />}
      </section>

      <section aria-labelledby="names-out">
        <h2 id="names-out" className="mb-3 text-card font-bold">Names taken out</h2>
        {names?.length ? (
          <Table label="Names taken out">
            <thead><tr><Th>Name</Th><Th>Company</Th><Th>Note</Th><Th>Date</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
            <tbody>
              {names.map((r) => {
                const o = r.org as unknown as Named;
                return (
                  <tr key={r.id}>
                    <Td className="font-bold">{r.name}</Td>
                    <Td><Link href={`/admin/companies/${o.id}`} className="underline">{o.name}</Link></Td>
                    <Td>{r.note}</Td>
                    <Td className="whitespace-nowrap text-meta">{day(r.created_at)}</Td>
                    <Td className="text-right"><ShowName id={r.id} name={r.name} /></Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        ) : <Empty title="No names taken out" line="A name on this list is left out of that company's posts, including new ones." />}
      </section>
    </div>
  );
}
