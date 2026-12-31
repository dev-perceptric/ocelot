import Link from "next/link";
import { Empty, Pagination, Table, Tag, Td, Th } from "@/components/ui";
import { requireAdmin } from "@/lib/admin";
import { unusedValue } from "@/lib/dataPacks";
import { dollars } from "@/lib/packages";
import { createAdmin } from "@/lib/supabase/server";
import { ApiTexts, DataAccountActions, DataOpen, DataSales, InviteToApi, RefundPack, RefundUnused, Uninvite } from "../AdminButtons";
import { day } from "../format";

export const dynamic = "force-dynamic";
const PAGE = 50;
const STATUS = {
  paid: { label: "Paid", tone: "success" }, refunding: { label: "Refund not finished", tone: "warning" },
  refunded: { label: "Refunded", tone: "neutral" }, partly_refunded: { label: "Partly refunded", tone: "neutral" }, failed: { label: "Failed", tone: "danger" },
} as const;

// Accounts for the jobs API (docs/m16-jobs-api.md), newest first, and the companies left out of it.
export default async function DataAccounts({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { supabase } = await requireAdmin();
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const db = createAdmin();
  const now = new Date().toISOString();
  const { data: owner } = await supabase.rpc("is_platform_owner");
  const [{ data: settings }, { data, error }, { data: hidden }, { data: invites }, { data: orders, error: noOrders }] = await Promise.all([
    db.from("app_settings").select("data_open, data_texts, data_sales").single(),
    db.from("data_accounts").select("id, name, owner_id, unlimited, suspended_at, suspended_reason, created_at, data_keys(revoked_at), data_credits(amount, used, expires_at), data_agreements(version), data_usage(jobs, companies, credits, calls)")
      .order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE),
    db.from("data_hidden_orgs").select("org_id, note, created_at, org:orgs(name)").order("created_at", { ascending: false }),
    db.from("data_invites").select("email, created_at").order("created_at", { ascending: false }),
    db.from("data_orders").select("id, account_id, account_name, credits, amount_cents, currency, status, stripe_payment_intent, receipt_url, created_at, refund_credits, refund_cents, data_credits(amount, used, expires_at)")
      .neq("status", "pending").order("created_at", { ascending: false }).limit(100),
  ]);
  if (error ?? noOrders) throw error ?? noOrders;
  const rows = data.slice(0, PAGE);
  const { data: people } = await db.from("profiles").select("id, email").in("id", rows.map((r) => r.owner_id));
  const email = new Map((people ?? []).map((p) => [p.id, p.email]));
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0).toLocaleString("en-US");

  return (
    <div className="flex flex-col gap-10">
      <section>
        <h1 className="text-title font-bold">API</h1>
        <p className="mt-2 text-body text-muted">{settings?.data_open ? "Open. Anyone with a confirmed email can make an account." : "New sign-ups are paused. Only admins and invited people can make an account, at joinocelot.com/data/account."}</p>
        <div className="mt-4"><DataOpen on={settings?.data_open === true} /></div>
        <div className="mt-6">
          {rows.length ? (
            <Table label="Accounts">
              <thead><tr><Th>Account</Th><Th>Credits left</Th><Th>Used</Th><Th>Jobs sent</Th><Th>Companies sent</Th><Th>Calls</Th><Th>Keys</Th><Th>Joined</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <Td>
                      <span className="font-bold">{r.name}</span>{r.suspended_at ? <span className="ml-2"><Tag tone="danger">Suspended</Tag></span> : null}{r.unlimited ? <span className="ml-2"><Tag>Unlimited</Tag></span> : null}
                      <Link href={`/admin/people/${r.owner_id}`} className="block text-meta text-muted underline">{email.get(r.owner_id)}</Link>
                      {r.suspended_at ? <span className="block text-meta">{r.suspended_reason}</span> : null}
                      {r.data_agreements.length ? null : <span className="block text-meta text-muted">Hasn&apos;t agreed to the terms yet</span>}
                    </Td>
                    <Td>{r.unlimited ? "No limit" : sum(r.data_credits.filter((c) => c.expires_at > now).map((c) => c.amount - c.used))}</Td>
                    <Td>{sum(r.data_usage.map((u) => u.credits))}</Td>
                    <Td>{sum(r.data_usage.map((u) => u.jobs))}</Td>
                    <Td>{sum(r.data_usage.map((u) => u.companies))}</Td>
                    <Td>{sum(r.data_usage.map((u) => u.calls))}</Td>
                    <Td>{r.data_keys.filter((k) => !k.revoked_at).length}</Td>
                    <Td className="whitespace-nowrap text-meta">{day(r.created_at)}</Td>
                    <Td><DataAccountActions id={r.id} name={r.name} suspended={Boolean(r.suspended_at)} unlimited={r.unlimited} owner={Boolean(owner)} /></Td>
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
        <p className="mt-2 text-body text-muted">They can make an account even while sign-ups are paused. Each one gets an email with the link.</p>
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
      <section aria-labelledby="selling">
        <h2 id="selling" className="text-card font-bold">Selling credits</h2>
        <p className="mb-4 mt-2 max-w-[640px] text-body text-muted">{settings?.data_sales ? `On. Anyone with an account can buy a pack.${settings.data_open ? "" : " The pricing page doesn't sell them while sign-ups are paused."}` : "Off. Only admins can buy a pack, at joinocelot.com/data/account/credits, so you can try it with a real card."}</p>
        <DataSales on={settings?.data_sales === true} />
        {orders?.length ? (
          <div className="mt-6">
            <Table label="Orders">
              <thead><tr><Th>Date</Th><Th>Account</Th><Th>Credits</Th><Th>Amount</Th><Th>Status</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
              <tbody>
                {orders.map((o) => {
                  const st = STATUS[o.status as keyof typeof STATUS];
                  // One pack an order, so the database gives it as one record.
                  const pack = o.data_credits as unknown as { amount: number; used: number; expires_at: string } | null;
                  const unused = pack && pack.expires_at > now ? pack.amount - pack.used : 0;
                  const worth = unusedValue(o.amount_cents, o.credits, unused);
                  const paidFor = Boolean(o.stripe_payment_intent) && ["paid", "refunding", "failed"].includes(o.status);
                  return (
                    <tr key={o.id}>
                      <Td className="whitespace-nowrap text-meta">{day(o.created_at)}</Td>
                      <Td>{o.account_name}{o.account_id ? null : <span className="block text-meta text-muted">Account deleted</span>}</Td>
                      <Td>{o.credits.toLocaleString("en-US")}{pack?.used ? <span className="block text-meta text-muted">{pack.used.toLocaleString("en-US")} used</span> : null}</Td>
                      <Td>{dollars(o.amount_cents, o.currency)}</Td>
                      <Td>
                        <Tag tone={st?.tone}>{st?.label ?? o.status}</Tag>
                        {o.status === "failed" && o.stripe_payment_intent ? <span className="block text-meta">Money came in, but not the right amount</span> : null}
                        {o.refund_cents && o.refund_credits ? <span className="block text-meta text-muted">{dollars(o.refund_cents, o.currency)} for {o.refund_credits.toLocaleString("en-US")} unused credits</span> : null}
                      </Td>
                      <Td>
                        <div className="flex items-center justify-end gap-3">
                          {o.receipt_url ? <a href={o.receipt_url} target="_blank" rel="noopener" className="text-meta underline">Receipt</a> : null}
                          {paidFor && (o.refund_cents || !pack?.used) ? <RefundPack id={o.id} what={`${dollars(o.refund_cents ?? o.amount_cents, o.currency)} to ${o.account_name}`} credits={(o.refund_credits ?? o.credits).toLocaleString("en-US")} />
                            : paidFor && worth ? <RefundUnused id={o.id} name={o.account_name} back={dollars(worth, o.currency)} unused={unused.toLocaleString("en-US")} credits={o.credits.toLocaleString("en-US")} /> : null}
                        </div>
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </div>
        ) : null}
      </section>
      <section>
        <h2 className="text-card font-bold">Job text</h2>
        <p className="mb-4 mt-2 max-w-[640px] text-body text-muted">{settings?.data_texts === false ? "Left out. Customers get the title, places, pay, dates and links." : "Sent, with email addresses and phone numbers taken out."}</p>
        <ApiTexts on={settings?.data_texts !== false} />
      </section>
      <section>
        <h2 className="text-card font-bold">Companies left out</h2>
        <p className="mt-2 text-body text-muted">Their jobs stay on the website and are never sent through the API. Add or remove one on the company&apos;s page in Admin. For one job or one person&apos;s name, use <Link href="/admin/removals" className="underline">Removals</Link>.</p>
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
