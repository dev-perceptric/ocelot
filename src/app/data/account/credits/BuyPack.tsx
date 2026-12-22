"use client";

import { useActionState } from "react";
import { keepValues } from "@/components/forms";
import { Button, RadioCards } from "@/components/ui";
import { DATA_PACKS, PACK_MONTHS, perThousand } from "@/lib/dataPacks";
import { dollars } from "@/lib/packages";
import { buyCredits, type BuyState } from "./actions";

export function BuyPack({ picked }: { picked: number }) {
  const [state, action, pending] = useActionState<BuyState, FormData>(buyCredits, {});
  return (
    <form onSubmit={keepValues(action)} className="mt-4 flex max-w-[640px] flex-col gap-4">
      <RadioCards name="credits" legend="How many credits do you need?" defaultValue={String(picked)} required
        options={DATA_PACKS.map((p) => ({ value: String(p.credits), label: `${p.credits.toLocaleString("en-US")} for ${dollars(p.cents)}`, line: `${perThousand(p)} per 1,000 credits` }))} />
      {state.error ? <p className="text-meta text-danger" role="alert">{state.error}</p> : null}
      <p className="text-body text-muted">You&apos;ll pay once by card on Stripe&apos;s page, and nothing renews by itself. Your credits last {PACK_MONTHS} months.</p>
      <div><Button type="submit" disabled={pending} aria-busy={pending}>{pending ? "Opening Stripe" : "Continue to payment"}</Button></div>
    </form>
  );
}
