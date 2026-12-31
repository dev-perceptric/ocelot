import Link from "next/link";
import { ButtonLink, Empty, Tag } from "@/components/ui";
import { buying, myDataAccount, utcDay } from "@/lib/dataAccount";
import { lastDays } from "@/lib/dataApi/usage";
import { COMPANY_CREDITS } from "@/lib/dataPacks";
import { AgreeFirst, CreateAccount, Keys, Rename } from "./AccountParts";
import { UseByDay } from "./UseByDay";

export const dynamic = "force-dynamic";
const MAX_KEYS = 5;
const DAYS = 30;

export default async function DataAccount() {
  const mine = await myDataAccount();
  if (!mine) return null;
  const { supabase, account } = mine;

  if (!account) {
    const { data: may } = await supabase.rpc("can_create_data_account");
    if (!may) {
      return <Empty title="New sign-ups are paused" line="Leave your email and we'll write to you when they open again." action={<ButtonLink href="/early-access">Leave your email</ButtonLink>} />;
    }
    return (
      <>
        <h1 className="text-title font-bold">Get jobs and company data in your own app</h1>
        <p className="mb-6 mt-2 max-w-[640px] text-body text-muted">Name your account and you&apos;ll get 250 free credits every month. A job uses 1 credit, and a company with its tools and signals uses {COMPANY_CREDITS}.</p>
        <CreateAccount />
      </>
    );
  }

  const since = lastDays([], DAYS)[0].day;
  const [{ data: balance, error: noBalance }, { data: keys, error: noKeys }, { data: days, error: noDays }, { data: agreed, error: noAgreed }, sale] = await Promise.all([
    supabase.rpc("data_balance").single(),
    supabase.from("data_keys").select("id, name, hint, created_at, last_used_at").is("revoked_at", null).order("created_at"),
    supabase.from("data_usage").select("day, credits, jobs, companies, calls").gte("day", since),
    supabase.from("data_agreements").select("version, agreed_at").order("agreed_at", { ascending: false }).limit(1),
    buying(supabase),
  ]);
  if (noBalance ?? noKeys ?? noDays ?? noAgreed) throw noBalance ?? noKeys ?? noDays ?? noAgreed;
  const terms = agreed[0];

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
            : <>Make a key below, then follow <Link href="/docs/api/quickstart" className="underline">the docs</Link> to get your first jobs and companies in about 5 minutes.</>}
        </p>
      </div>

      {terms || account.suspended_at ? null : <AgreeFirst />}

      <section aria-labelledby="credits" className="flex max-w-[640px] flex-wrap items-center justify-between gap-4 border border-border bg-surface p-5 rounded-[var(--radius-card)]">
        <div>
          <h2 id="credits" className="text-meta font-bold text-muted">Credits</h2>
          <p className="text-title font-bold">{account.unlimited ? "Unlimited" : `${balance.left_now.toLocaleString("en-US")} left`}</p>
        </div>
        {account.unlimited ? null : <ButtonLink href="/data/account/credits" variant="outline">{sale === "off" || account.suspended_at ? "See your credits" : "Add credits"}</ButtonLink>}
      </section>

      <Keys max={MAX_KEYS} canCreate={!account.suspended_at && Boolean(terms)}
        keys={keys.map((k) => ({ id: k.id, name: k.name, hint: k.hint, created: utcDay(k.created_at), used: k.last_used_at ? utcDay(k.last_used_at) : null }))} />

      <UseByDay days={lastDays(days, DAYS)} />

      {terms ? <p className="text-meta text-muted">You last agreed to the <Link href="/terms/api" className="underline">API terms</Link> on {utcDay(terms.agreed_at)}.</p> : null}
    </div>
  );
}
