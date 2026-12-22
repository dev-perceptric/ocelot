import { ButtonLink, Empty, Tag } from "@/components/ui";
import { currentUser } from "@/lib/supabase/server";
import { CreateAccount, Keys, Rename } from "./AccountParts";

export const dynamic = "force-dynamic";
const MAX_KEYS = 5;
// Months and days are counted in UTC, so the dates here are too.
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
const KIND: Record<string, string> = { free: "Free this month", bought: "Bought", gift: "From Ocelot" };

export default async function DataAccount() {
  const { supabase, user } = await currentUser();
  if (!user) return null;
  const { data: account, error } = await supabase.from("data_accounts").select("id, name, suspended_at").eq("owner_id", user.id).maybeSingle();
  if (error) throw error;

  if (!account) {
    const [{ data: settings }, { data: admin }] = await Promise.all([
      supabase.from("app_settings").select("data_open").single(), supabase.rpc("is_admin"),
    ]);
    if (!settings?.data_open && !admin) {
      return <Empty title="The jobs API isn't open yet" line="Leave your email and we'll write to you when it is." action={<ButtonLink href="/early-access">Ask for early access</ButtonLink>} />;
    }
    return (
      <>
        <h1 className="text-title font-bold">Get jobs from Ocelot in your own app</h1>
        <p className="mb-6 mt-2 max-w-[640px] text-body text-muted">Name your account and you&apos;ll get 250 free credits every month. One credit is one job.</p>
        <CreateAccount />
      </>
    );
  }

  // The balance first: asking for it adds this month's free credits, which the list below then shows.
  const { data: balance, error: noBalance } = await supabase.rpc("data_balance").single();
  if (noBalance) throw noBalance;
  const [{ data: keys, error: noKeys }, { data: lots, error: noLots }] = await Promise.all([
    supabase.from("data_keys").select("id, name, hint, created_at, last_used_at").is("revoked_at", null).order("created_at"),
    supabase.from("data_credits").select("id, kind, amount, used, expires_at").gt("expires_at", new Date().toISOString()).order("expires_at").order("created_at"),
  ]);
  if (noKeys ?? noLots) throw noKeys ?? noLots;
  const open = (lots ?? []).filter((l) => l.used < l.amount || l.kind === "free");

  return (
    <div className="flex flex-col gap-10">
      <div>
        <div className="flex flex-wrap items-center gap-4">
          <h1 className="text-title font-bold">{account.name}</h1>
          {account.suspended_at ? <Tag tone="danger">Suspended</Tag> : null}
          <Rename id={account.id} name={account.name} />
        </div>
        <p className="mt-2 max-w-[640px] text-body text-muted">
          {account.suspended_at ? "This account is suspended, so its keys don't work. Write to hello@joinocelot.com and we'll sort it out together."
            : "The API doesn't answer calls yet. You can make your keys now, and they'll work the day it opens."}
        </p>
      </div>

      <section aria-labelledby="credits">
        <h2 id="credits" className="text-card font-bold">Credits</h2>
        <p className="mt-2 text-title font-bold">{balance.left_now.toLocaleString("en-US")} left</p>
        <p className="mt-1 max-w-[640px] text-body text-muted">One credit is one job, with its company. A job you already have is free for 90 days. The credits that end first are used first.</p>
        <ul className="mt-4 max-w-[640px] divide-y divide-border border border-border bg-surface rounded-[var(--radius-card)]">
          {open.map((l) => (
            <li key={l.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-5 py-4">
              <span className="text-body font-bold">{KIND[l.kind] ?? l.kind}</span>
              <span className="text-body">{(l.amount - l.used).toLocaleString("en-US")} of {l.amount.toLocaleString("en-US")} left</span>
              <span className="w-full text-meta text-muted">{l.kind === "free" ? `250 new ones arrive on ${day(l.expires_at)}` : `Use them by ${day(l.expires_at)}`}</span>
            </li>
          ))}
        </ul>
      </section>

      <Keys max={MAX_KEYS} canCreate={!account.suspended_at}
        keys={(keys ?? []).map((k) => ({ id: k.id, name: k.name, hint: k.hint, created: day(k.created_at), used: k.last_used_at ? day(k.last_used_at) : null }))} />
    </div>
  );
}
