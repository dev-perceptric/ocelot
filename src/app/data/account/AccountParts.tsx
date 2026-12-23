"use client";

import { Check, Copy } from "lucide-react";
import { useActionState, useRef, useState, useTransition } from "react";
import { AgreeToTerms } from "@/components/AgreeToTerms";
import { askConfirm, askText, Modal } from "@/components/Dialog";
import { keepValues } from "@/components/forms";
import { toast } from "@/components/Toast";
import { Button, Field, inputClass } from "@/components/ui";
import { agreeToTerms, createAccount, createKey, renameAccount, revokeKey, type AccountState } from "./actions";

export function CreateAccount() {
  const [state, action, pending] = useActionState<AccountState, FormData>(createAccount, {});
  return (
    <form onSubmit={keepValues(action)} className="flex max-w-[480px] flex-col gap-4">
      <Field label="Company or project name" htmlFor="name" error={state.error}>
        <input id="name" name="name" required maxLength={120} className={inputClass} autoComplete="organization" />
      </Field>
      <AgreeToTerms />
      <div><Button type="submit" disabled={pending} aria-busy={pending}>{pending ? "Creating" : "Create account"}</Button></div>
    </form>
  );
}

// Shown on top of the page until an account from before the terms has agreed to them.
export function AgreeFirst() {
  const [state, action, pending] = useActionState<AccountState, FormData>(agreeToTerms, {});
  return (
    <section aria-labelledby="agree" className="max-w-[640px] border border-border bg-surface p-5 rounded-[var(--radius-card)]">
      <h2 id="agree" className="text-card font-bold">The API has terms now</h2>
      <p className="mt-2 text-body text-muted">They say what you can build with the data and what we promise you in return. The keys you have keep working while you read them. You&apos;ll need to agree before you make a new key or buy credits.</p>
      <form onSubmit={keepValues(action)} className="mt-3 flex flex-col gap-3">
        <AgreeToTerms />
        {state.error ? <p className="text-meta text-danger" role="alert">{state.error}</p> : null}
        <div><Button type="submit" disabled={pending} aria-busy={pending}>{pending ? "Saving" : "Agree to the terms"}</Button></div>
      </form>
    </section>
  );
}

export function Rename({ id, name }: { id: string; name: string }) {
  const [pending, start] = useTransition();
  return (
    <Button variant="outline" disabled={pending} aria-busy={pending} onClick={() => start(async () => {
      const next = await askText({ title: "Rename your account", label: "Company or project name", initial: name });
      if (next === null) return;
      const r = await renameAccount(id, next);
      toast(r.ok ? "Account renamed" : r.message ?? "That didn't work. Try again.");
    })}>Rename</Button>
  );
}

export type KeyRow = { id: string; name: string; hint: string; created: string; used: string | null };

export function Keys({ keys, max, canCreate }: { keys: KeyRow[]; max: number; canCreate: boolean }) {
  const [pending, start] = useTransition();
  const [made, setMade] = useState<string | null>(null);
  const [copied, setCopied] = useState<"no" | "yes" | "failed">("no");
  const field = useRef<HTMLInputElement>(null);

  const add = () => start(async () => {
    const name = await askText({ title: "Create a key", label: "Name, so you know it later (like Website)", confirm: "Create key" });
    if (name === null) return;
    const r = await createKey(name);
    if (r.key) { setCopied("no"); setMade(r.key); } else toast(r.error ?? "That didn't work. Try again.");
  });
  const off = (k: KeyRow) => start(async () => {
    if (!(await askConfirm({ title: `Switch off ${k.name}?`, body: "Anything using this key stops working right away, and it can't be switched back on.", confirm: "Switch off key", danger: true }))) return;
    const r = await revokeKey(k.id);
    toast(r.ok ? `${k.name} is switched off` : r.message ?? "That didn't work. Try again.");
  });
  const copy = async () => {
    try { await navigator.clipboard.writeText(made!); setCopied("yes"); } catch { field.current?.select(); setCopied("failed"); }
  };

  return (
    <section aria-labelledby="keys">
      <div className="flex max-w-[640px] flex-wrap items-center justify-between gap-4">
        <h2 id="keys" className="text-card font-bold">Keys</h2>
        <Button onClick={add} variant={canCreate ? undefined : "outline"} disabled={pending || !canCreate || keys.length >= max} aria-busy={pending}>Create a key</Button>
      </div>
      <p className="mt-2 max-w-[640px] text-body text-muted">
        A key is a password for your app. Keep it on your server and out of web pages, because anyone who has it can spend your credits.
        {keys.length >= max ? ` You have ${max} keys, the most at one time. Switch one off to make another.` : ""}
      </p>
      <div className="mt-4">
        {keys.length ? (
          <ul className="max-w-[640px] divide-y divide-border border border-border bg-surface rounded-[var(--radius-card)]">
            {keys.map((k) => (
              <li key={k.id} className="flex items-center justify-between gap-6 px-5 py-3">
                <div className="min-w-0">
                  <p className="break-words text-body font-bold">{k.name}</p>
                  <p className="text-meta text-muted">Ends in {k.hint}. Created {k.created}. {k.used ? `Last used ${k.used}.` : "Not used yet."}</p>
                </div>
                <button type="button" disabled={pending} onClick={() => off(k)} aria-label={`Switch off ${k.name}`} className="min-h-11 shrink-0 px-2 text-meta underline">Switch off</button>
              </li>
            ))}
          </ul>
        ) : <p className="text-body">No keys yet.</p>}
      </div>
      <Modal open={made !== null} onClose={() => setMade(null)} title="Your new key"
        footer={<Button variant="outline" onClick={() => setMade(null)}>I&apos;ve saved it</Button>}>
        <p>Copy it now and keep it somewhere safe. Ocelot doesn&apos;t keep a copy, so this is the only time you&apos;ll see it.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <input ref={field} readOnly value={made ?? ""} aria-label="Key" onFocus={(e) => e.target.select()} className={`${inputClass} min-w-0 flex-1 basis-[280px]`} />
          <Button onClick={copy} className="gap-2">{copied === "yes" ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />}{copied === "yes" ? "Copied" : "Copy key"}</Button>
        </div>
        <p aria-live="polite" className="mt-2 text-meta text-muted">{copied === "failed" ? "Your browser didn't allow copying. The key is selected, so you can copy it yourself." : ""}</p>
      </Modal>
    </section>
  );
}
