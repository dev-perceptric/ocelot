import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PaymentWait } from "@/components/PaymentWait";
import { Table, Tag, Td, Th } from "@/components/ui";
import { buying, myDataAccount, utcDay } from "@/lib/dataAccount";
import { COMPANY_CREDITS, DATA_PACKS, packOf, REPEAT_DAYS } from "@/lib/dataPacks";
import { dollars } from "@/lib/packages";
import { BuyPack } from "./BuyPack";

export const metadata: Metadata = { title: "Credits" };
export const dynamic = "force-dynamic";

const KIND: Record<string, string> = { free: "Free this month", bought: "Bought", gift: "From Ocelot" };
const STATUS = {
  paid: { label: "Paid", tone: "success" }, refunding: { label: "Refund on its way", tone: "warning" },
  refunded: { label: "Refunded", tone: "neutral" }, partly_refunded: { label: "Partly refunded", tone: "neutral" }, failed: { label: "Not completed", tone: "neutral" },
} as const;
const n = (x: number) => x.toLocaleString("en-US");
const NOTE = "max-w-[640px] border border-border bg-surface p-4 text-body rounded-[var(--radius-card)]";

export default async function Credits({ searchParams }: { searchParams: Promise<{ order?: string; pack?: string }> }) {
  const mine = await myDataAccount();
  if (!mine) return null;
  const { supabase, account } = mine;
  if (!account) redirect("/data/account");
  const q = await searchParams;

  // The balance first: asking for it adds this month's free credits, which the list below then shows.
  const { data: balance, error: noBalance } = await supabase.rpc("data_balance").single();
  if (noBalance) throw noBalance;
  const [{ data: lots, error: noLots }, { data: orders, error: noOrders }, sale] = await Promise.all([
    supabase.from("data_credits").select("id, kind, amount, used, expires_at").gt("expires_at", new Date().toISOString()).order("expires_at").order("created_at"),
    supabase.from("data_orders").select("id, credits, amount_cents, currency, status, refund_credits, refund_cents, receipt_url, created_at").order("created_at", { ascending: false }).limit(100),
    buying(supabase),
  ]);
  if (noLots ?? noOrders) throw noLots ?? noOrders;
  const open = lots.filter((l) => l.used < l.amount || l.kind === "free");
  const back = orders.find((o) => o.id === q.order); // the order Stripe just sent them back for
  const done = orders.filter((o) => o.status !== "pending");

  return (
    <div className="flex flex-col gap-10">
      <div>
        <h1 className="text-title font-bold">Credits</h1>
        {back?.status === "pending" ? <PaymentWait /> : null}
        {back?.status === "paid" ? <p className={`mt-4 ${NOTE}`} role="status">Your {n(back.credits)} new credits are ready to use. Thank you for buying them.</p> : null}
        {back?.status === "failed" ? <p className={`mt-4 ${NOTE}`} role="status">Something went wrong with that payment, so no credits were added. Write to hello@joinocelot.com and we&apos;ll sort it out with you.</p> : null}
        <p className="mt-4 text-title font-bold">{n(balance.left_now)} left</p>
        <p className="mt-1 max-w-[640px] text-body text-muted">A job uses 1 credit, and a company with its tools and signals uses {COMPANY_CREDITS}. Anything you already have is free again for {REPEAT_DAYS} days. The credits that end first are used first.</p>
        <ul className="mt-4 max-w-[640px] divide-y divide-border border border-border bg-surface rounded-[var(--radius-card)]">
          {open.map((l) => (
            <li key={l.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-5 py-4">
              <span className="text-body font-bold">{KIND[l.kind] ?? l.kind}</span>
              <span className="text-body">{n(l.amount - l.used)} of {n(l.amount)} left</span>
              <span className="w-full text-meta text-muted">{l.kind === "free" ? `250 new ones arrive on ${utcDay(l.expires_at)}` : `Use them by ${utcDay(l.expires_at)}`}</span>
            </li>
          ))}
        </ul>
      </div>

      <section aria-labelledby="add">
        <h2 id="add" className="text-card font-bold">Add credits</h2>
        {account.suspended_at ? <p className="mt-2 max-w-[640px] text-body">This account is suspended, so it can&apos;t buy credits. Write to hello@joinocelot.com and we&apos;ll sort it out together.</p>
          : sale === "off" ? <p className="mt-2 max-w-[640px] text-body text-muted">Packs aren&apos;t on sale yet. If you run out while you&apos;re testing, write to hello@joinocelot.com and we&apos;ll add some for you.</p>
            : <>
              {sale === "admins" ? <p className={`mt-4 ${NOTE}`}>Only Ocelot&apos;s admins see this for now. Turn sales on in Admin, API.</p> : null}
              <BuyPack picked={(packOf(q.pack) ?? DATA_PACKS[0]).credits} />
            </>}
      </section>

      {done.length ? (
        <section aria-labelledby="payments">
          <h2 id="payments" className="mb-3 text-card font-bold">Payments</h2>
          <div className="max-w-[860px]">
            <Table label="Payments">
              <thead><tr><Th>Date</Th><Th>Credits</Th><Th>Amount</Th><Th>Status</Th><Th><span className="sr-only">Receipt</span></Th></tr></thead>
              <tbody>
                {done.map((o) => {
                  const st = STATUS[o.status as keyof typeof STATUS];
                  return (
                    <tr key={o.id}>
                      <Td className="whitespace-nowrap text-meta">{utcDay(o.created_at)}</Td>
                      <Td>{n(o.credits)}</Td>
                      <Td>{dollars(o.amount_cents, o.currency)}</Td>
                      <Td>
                        <Tag tone={st?.tone}>{st?.label ?? o.status}</Tag>
                        {o.refund_cents && o.refund_credits ? <span className="block text-meta text-muted">{dollars(o.refund_cents, o.currency)} for {n(o.refund_credits)} unused credits</span> : null}
                      </Td>
                      <Td className="text-right">{o.receipt_url ? <a href={o.receipt_url} target="_blank" rel="noopener" className="text-meta underline">Receipt</a> : null}</Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
