import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Tabs } from "@/components/Tabs";
import { ButtonLink, Table, Tag, Td, Th, ToolIntro } from "@/components/ui";
import { daysLeft } from "@/lib/hiringOverview";
import { JOB_STATUS } from "@/lib/jobStatus";
import { formatSalary, type Job } from "@/lib/jobs";
import { myOrgs } from "@/lib/org";

export const metadata: Metadata = { title: "Jobs" };
export const dynamic = "force-dynamic";

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "");
const n = (x: number) => x.toLocaleString("en-US");
const GROUPS = { live: ["published"], drafts: ["draft", "pending_review", "rejected"], closed: ["closed", "expired", "suspended"] } as const;
type Group = keyof typeof GROUPS;

// Jobs by where they stand, each with its views, applicants and days left (docs/m10-hiring.md, part 1).
export default async function Jobs({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { supabase, current } = await myOrgs();
  if (!current) redirect("/employer");
  const sp = await searchParams;
  const [{ data: jobs }, { data: statRows }] = await Promise.all([
    supabase.from("jobs").select("id, title, status, updated_at, published_at, expires_at, review_note, salary_min, salary_max, salary_currency, salary_period")
      .eq("org_id", current.id).order("updated_at", { ascending: false }),
    supabase.rpc("job_stats", { p_org: current.id }),
  ]);

  if (!jobs?.length) {
    return <ToolIntro title="Post your first job" line="Write the role, where you can hire from and the pay. Ocelot reviews it, then it goes live for 30 days." action={<ButtonLink href="/employer/jobs/new">Post a job</ButtonLink>} />;
  }
  const stats = new Map((statRows ?? []).map((s) => [s.job_id, s]));
  const of = (g: Group) => jobs.filter((j) => (GROUPS[g] as readonly string[]).includes(j.status));
  const fallback: Group = of("live").length ? "live" : of("drafts").length ? "drafts" : "closed";
  const tab: Group = sp.tab && sp.tab in GROUPS ? (sp.tab as Group) : fallback;
  const list = of(tab);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-title font-bold">Jobs</h1>
        <ButtonLink href="/employer/jobs/new">Post a job</ButtonLink>
      </div>
      <div className="mt-6">
        <Tabs current={tab} base="/employer/jobs" items={[
          { key: "live", label: `Live ${of("live").length}` }, { key: "drafts", label: `Drafts and review ${of("drafts").length}` }, { key: "closed", label: `Closed ${of("closed").length}` },
        ]} />
      </div>
      <div className="mt-6">
        {list.length ? (
          <Table label="Jobs">
            <thead><tr><Th>Job</Th><Th>Status</Th><Th className="text-right">Views</Th><Th className="text-right">Applicants</Th><Th className="hidden sm:table-cell">{tab === "live" ? "Ends" : "Updated"}</Th></tr></thead>
            <tbody>
              {list.map((j) => {
                const s = stats.get(j.id), left = j.status === "published" ? daysLeft(j.expires_at) : null;
                const pay = formatSalary(j as unknown as Job);
                const applies = Number(s?.applies ?? 0), fresh = Number(s?.new_applies ?? 0);
                return (
                  <tr key={j.id}>
                    <Td>
                      <Link href={`/employer/jobs/${j.id}`} className="font-bold hover:underline">{j.title || "Untitled job"}</Link>
                      {pay ? <p className="text-meta text-muted">{pay}</p> : j.status === "published" ? <p className="mt-1"><Tag tone="warning">No pay shown</Tag></p> : null}
                    </Td>
                    <Td><Tag tone={JOB_STATUS[j.status]?.tone}>{JOB_STATUS[j.status]?.label ?? j.status}</Tag></Td>
                    <Td className="text-right tabular-nums">{s && Number(s.views) ? n(Number(s.views)) : ""}</Td>
                    <Td className="text-right tabular-nums">
                      {applies ? <Link href={`/employer/applicants?job=${j.id}`} className="font-bold underline">{n(applies)}</Link> : ""}
                      {fresh ? <span className="ml-2"><Tag tone="info">{n(fresh)} new</Tag></span> : null}
                    </Td>
                    <Td className="hidden text-meta sm:table-cell">
                      {left !== null ? (left <= 7 ? <Tag tone="warning">{left === 0 ? "Today" : left === 1 ? "Tomorrow" : `In ${left} days`}</Tag> : day(j.expires_at)) : day(j.updated_at)}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        ) : <p className="text-body text-muted">No jobs here.</p>}
      </div>
    </>
  );
}
