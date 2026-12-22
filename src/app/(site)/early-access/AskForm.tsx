"use client";

import Link from "next/link";
import { useActionState, useId } from "react";
import { keepValues } from "@/components/forms";
import { Button, Checkbox, Field, inputClass, textAreaClass } from "@/components/ui";
import { USES } from "@/lib/earlyAccess";
import { askForAccess, type AskState } from "./actions";

// Asks for early access to the hiring data. use: what they pressed on the home page, ticked for them.
export function AskForm({ use }: { use?: string }) {
  const id = useId();
  const [state, action, pending] = useActionState<AskState, FormData>(askForAccess, {});
  if (state.done) {
    return (
      <div role="status">
        <h2 className="text-card font-bold">Thanks, you&apos;re on the list</h2>
        <p className="mt-2 text-body">We&apos;ll email you when there&apos;s something for you to try. If your plans change, send the form again with the same email and we&apos;ll update it.</p>
      </div>
    );
  }
  return (
    <form onSubmit={keepValues(action)} className="flex flex-col gap-5" noValidate>
      <Field label="Work email" htmlFor={`${id}-email`}>
        <input id={`${id}-email`} name="email" type="email" autoComplete="email" required aria-invalid={Boolean(state.error)} aria-describedby={state.error ? `${id}-error` : undefined} className={inputClass} />
      </Field>
      <Field label="Company (optional)" htmlFor={`${id}-company`}>
        <input id={`${id}-company`} name="company" autoComplete="organization" maxLength={120} className={inputClass} />
      </Field>
      <fieldset>
        <legend className="mb-1 text-meta font-bold">How would you like to use it? (optional)</legend>
        <div className="grid sm:grid-cols-2">
          {USES.map((u) => <Checkbox key={u.key} id={`${id}-${u.key}`} name="uses" value={u.key} defaultChecked={u.key === use} label={u.label} />)}
        </div>
      </fieldset>
      <Field label="What are you hoping to find? (optional)" htmlFor={`${id}-note`}>
        <textarea id={`${id}-note`} name="note" maxLength={1000} className={`${textAreaClass} min-h-24`} />
      </Field>
      <div className="hidden" aria-hidden><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      {state.error ? <p id={`${id}-error`} className="text-meta text-danger" role="alert">{state.error}</p> : null}
      <Button type="submit" disabled={pending} aria-busy={pending} className="self-start">{pending ? "Sending" : "Get early access"}</Button>
      <p className="text-meta text-muted">We&apos;ll only use your email to tell you about Ocelot&apos;s hiring data. <Link href="/privacy" className="underline">Privacy</Link></p>
    </form>
  );
}
