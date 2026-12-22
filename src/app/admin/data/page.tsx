import Link from "next/link";
import { Empty, Pagination, Table, Tag, Td, Th } from "@/components/ui";
import { requireAdmin } from "@/lib/admin";
import { createAdmin } from "@/lib/supabase/server";
import { ApiTexts, DataAccountActions, InviteToApi, Uninvite } from "../AdminButtons";
import { day } from "../format";

export const dynamic = "force-dynamic";
const PAGE = 50;

// Accounts for the jobs API (docs/m16-jobs-api.md), newest first, and the companies left out of it.
export default async function DataAccounts({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireAdmin();
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const db = createAdmin();
  const now = new Date().toISOString();
  const [{ data: settings }, { data, error }, { data: hidden }, { data: invites }] = await Promise.all([
    db.from("app_settings").select("data_open, data_texts").single(),
    db.from("data_accounts").select("id, name, owner_id, suspended_at, suspended_reason, created_at, data_keys(revoked_at), data_credits(amount, used, expires_at), data_usage(jobs, credits, calls)")
      .order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE),
    db.from("data_hidden_orgs").select("org_id, note, created_at, org:orgs(name)").order("created_at", { ascending: false }),
    db.from("data_invites").select("email, created_at").order("created_at", { ascending: false }),
  ]);
  if (error) throw error;
  const rows = data.slice(0, PAGE);
  const { data: people } = await db.from("profiles").select("id, email").in("id", rows.map((r) => r.owner_id));
  const email = new Map((people ?? []).map((p) => [p.id, p.email]));
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0).toLocaleString("en-US");

  return (
    <div className="flex flex-col gap-10">
      <section>
        <h1 className="text-title font-bold">Jobs API</h1>
        <p className="mt-2 text-body text-muted">{settings?.data_open ? "Open. Anyone with a confirmed email can make an account." : "Not open yet. Only admins and invited people can make an account, at joinocelot.com/data/account."}</p>
        <div className="mt-6">
          {rows.length ? (
            <Table label="Accounts">
              <thead><tr><Th>Account</Th><Th>Credits left</Th><Th>Used</Th><Th>Jobs sent</Th><Th>Calls</Th><Th>Keys</Th><Th>Joined</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <Td>
                      <span className="font-bold">{r.name}</span>{r.suspended_at ? <span className="ml-2"><Tag tone="danger">Suspended</Tag></span> : null}
                      <Link href={`/admin/people/${r.owner_id}`} className="block text-meta text-muted underline">{email.get(r.owner_id)}</Link>
                      {r.suspended_at ? <span className="block text-meta">{r.suspended_reason}</span> : null}
                    </Td>
                    <Td>{sum(r.data_credits.filter((c) => c.expires_at > now).map((c) => c.amount - c.used))}</Td>
                    <Td>{sum(r.data_usage.map((u) => u.credits))}</Td>
                    <Td>{sum(r.data_usage.map((u) => u.jobs))}</Td>
                    <Td>{sum(r.data_usage.map((u) => u.calls))}</Td>
                    <Td>{r.data_keys.filter((k) => !k.revoked_at).length}</Td>
                    <Td className="whitespace-nowrap text-meta">{day(r.created_at)}</Td>
                    <Td><DataAccountActions id={r.id} name={r.name} suspended={Boolean(r.suspended_at)} /></Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          ) : <Empty title="No accounts yet" line="They show up here as people sign up for the API." />}
        </div>
        <Pagination page={page} hasNext={data.length > PAGE} href={(n) => `/admin/data?page=${n}`} />
      </section>
      <section>
        <div className="flex flex-wrap items-center gap-4">
          <h2 className="text-card font-bold">Invited people</h2>
          <InviteToApi />
        </div>
        <p className="mt-2 text-body text-muted">They can make an account before the API opens to everyone. Each one gets an email with the link.</p>
        {invites?.length ? (
          <ul className="mt-4 max-w-[640px] divide-y divide-border border border-border bg-surface rounded-[var(--radius-card)]">
            {invites.map((i) => (
              <li key={i.email} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3">
                <span className="min-w-0 break-words text-body">{i.email} <span className="text-meta text-muted">{day(i.created_at)}</span></span>
                <Uninvite email={i.email} />
              </li>
            ))}
          </ul>
        ) : <p className="mt-4 text-body">Nobody yet.</p>}
      </section>
      <section>
        <h2 className="text-card font-bold">Job text</h2>
        <p className="mb-4 mt-2 max-w-[640px] text-body text-muted">{settings?.data_texts === false ? "Left out. Customers get the title, places, pay, dates and links." : "Sent, with email addresses and phone numbers taken out."}</p>
        <ApiTexts on={settings?.data_texts !== false} />
      </section>
      <section>
        <h2 className="text-card font-bold">Companies left out</h2>
        <p className="mt-2 text-body text-muted">Their jobs stay on the website and are never sent through the API. Add or remove one on the company&apos;s page in Admin.</p>
        {hidden?.length ? (
          <ul className="mt-4 flex flex-col gap-2 text-body">
            {hidden.map((h) => (
              <li key={h.org_id}><Link href={`/admin/companies/${h.org_id}`} className="font-bold underline">{(h.org as unknown as { name: string }).name}</Link> <span className="text-meta text-muted">{h.note}, {day(h.created_at)}</span></li>
            ))}
          </ul>
        ) : <p className="mt-4 text-body">None so far.</p>}
      </section>
    </div>
  );
}
