"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { keepValues } from "@/components/forms";
import { Select } from "@/components/Select";
import { Button, Field, inputClass, textAreaClass } from "@/components/ui";
import { UploadResume } from "@/app/app/resumes/ResumeParts";
import { applyToJob, type ApplyState } from "./actions";

type Question = { id: string; prompt: string; required: boolean; kind?: string };

export function ApplyForm({ slug, userId, company, agency, email, profile, resumes, pick, questions }: {
  slug: string; userId: string; company: string; agency: string | null; email: string; profile: { full_name: string; phone: string };
  resumes: { id: string; name: string }[]; pick: { id: string; reason: string } | null; questions: Question[];
}) {
  const [state, action, pending] = useActionState<ApplyState, FormData>(applyToJob, {});
  // Starts on the résumé Ocelot picked for this job. A newly uploaded résumé arrives first in the list; pick it.
  const [seen, setSeen] = useState(resumes[0]?.id ?? "");
  const [resume, setResume] = useState(pick?.id ?? resumes[0]?.id ?? "");
  if ((resumes[0]?.id ?? "") !== seen) { setSeen(resumes[0]?.id ?? ""); setResume(resumes[0]?.id ?? ""); }
  const e = state.errors ?? {};
  const err = (k: string) => (e[k] ? { "aria-invalid": true, "aria-describedby": `${k}-error` } : {});

  return (
    <form onSubmit={keepValues(action)} className="mt-8 flex flex-col gap-6" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <section className="flex flex-col gap-4 border border-border bg-surface p-5 rounded-[var(--radius-card)]">
        <h2 className="text-card font-bold">You</h2>
        <Field label="Full name" htmlFor="full_name" error={e.full_name}>
          <input id="full_name" name="full_name" defaultValue={profile.full_name} maxLength={120} autoComplete="name" className={inputClass} {...err("full_name")} />
        </Field>
        <Field label="Phone (optional)" htmlFor="phone" error={e.phone}>
          <input id="phone" name="phone" type="tel" defaultValue={profile.phone} autoComplete="tel" className={inputClass} {...err("phone")} />
        </Field>
        <p className="text-meta text-muted">{agency ? `${agency} and ${company} also get` : "The company also gets"} {email} and your <Link href="/app/profile" className="underline">profile</Link>: headline, city, experience, languages and links.</p>
      </section>

      <section className="flex flex-col gap-3 border border-border bg-surface p-5 rounded-[var(--radius-card)]">
        <h2 className="text-card font-bold">Résumé</h2>
        {resumes.length ? (
          <Field label="Résumé to send" htmlFor="resume" error={e.resume}>
            <Select id="resume" name="resume" value={resume} onChange={(v) => setResume(v ?? "")} invalid={Boolean(e.resume)}
              options={resumes.map((r) => ({ value: r.id, label: r.name }))} />
          </Field>
        ) : null}
        {!resumes.length && e.resume ? <p id="resume-error" className="text-meta text-danger">{e.resume}</p>
          : resumes.length > 0 && pick && resume === pick.id ? (
            <p className="text-meta text-muted">Picked because it&apos;s {pick.reason}. <Link href="/app/resumes" className="underline">Tag your résumés</Link></p>
          ) : null}
        <div><UploadResume userId={userId} label={resumes.length ? "Upload another" : "Upload résumé"} variant="outline" /></div>
      </section>

      {questions.length ? (
        <section className="flex flex-col gap-4 border border-border bg-surface p-5 rounded-[var(--radius-card)]">
          <h2 className="text-card font-bold">Questions from the company</h2>
          {questions.map((q) => q.kind === "yes_no" ? (
            // A yes or no question (docs/m10-hiring.md, part 3).
            <fieldset key={q.id} className="flex flex-col gap-2" aria-describedby={e[`q_${q.id}`] ? `q_${q.id}-error` : undefined}>
              <legend className="text-meta font-bold">{q.required ? q.prompt : `${q.prompt} (optional)`}</legend>
              <div className="mt-1 flex gap-3">
                {(["yes", "no"] as const).map((v) => (
                  <label key={v} className="flex min-h-11 cursor-pointer items-center gap-2 border border-border bg-surface px-4 has-[:checked]:border-ink rounded-[var(--radius-control)]">
                    <input type="radio" name={`q_${q.id}`} value={v} className="size-5 accent-ink" />{v === "yes" ? "Yes" : "No"}
                  </label>
                ))}
              </div>
              {e[`q_${q.id}`] ? <p id={`q_${q.id}-error`} className="text-meta text-danger">{e[`q_${q.id}`]}</p> : null}
            </fieldset>
          ) : (
            <Field key={q.id} label={q.required ? q.prompt : `${q.prompt} (optional)`} htmlFor={`q_${q.id}`} error={e[`q_${q.id}`]}>
              <textarea id={`q_${q.id}`} name={`q_${q.id}`} rows={4} maxLength={2000} className={textAreaClass} {...err(`q_${q.id}`)} />
            </Field>
          ))}
        </section>
      ) : null}

      <Field label="Note to the company (optional)" htmlFor="note" error={e.note}>
        <textarea id="note" name="note" rows={5} maxLength={3000} className={textAreaClass} {...err("note")} />
      </Field>

      {state.error ? <p className="text-body text-danger" role="alert">{state.error}</p> : null}
      {agency ? (
        <p className="border border-border bg-surface p-4 text-body rounded-[var(--radius-card)]">
          Your application goes to <strong>{agency}</strong>, a recruiting agency hiring for <strong>{company}</strong>. Both can see what you send.
        </p>
      ) : null}
      <div><Button type="submit" disabled={pending} aria-busy={pending}>{pending ? "Sending" : "Send application"}</Button></div>
    </form>
  );
}
