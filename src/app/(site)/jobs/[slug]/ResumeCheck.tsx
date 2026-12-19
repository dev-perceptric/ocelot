"use client";

import { Copy, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Modal } from "@/components/Dialog";
import { Select } from "@/components/Select";
import { toast } from "@/components/Toast";
import { Button, Loading, Tag } from "@/components/ui";
import { scoreLabel, scoreTone, type CheckResult } from "@/lib/resumeCheck";
import { checkResume } from "./checkResume";

type Props = {
  jobId: string;
  resumes: { id: string; name: string }[];
  pick: string;
  pickWhy: string | null;
  saved: Record<string, CheckResult>;
  left: number; // checks left today
};

// "Optimize my résumé for this job" (docs/m12-resume-check.md). Shown on a job page to a signed-in person with a
// résumé, only when the server has an AI key. The check runs on the server; this only shows the result.
export function ResumeCheck({ jobId, resumes, pick, pickWhy, saved, left }: Props) {
  const [open, setOpen] = useState(false);
  const [resume, setResume] = useState(pick);
  const [results, setResults] = useState(saved);
  const [remaining, setRemaining] = useState(left);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const result = results[resume];

  const run = () => start(async () => {
    setError(null);
    const out = await checkResume(jobId, resume);
    if (!out.ok) { setError(out.message); return; }
    setResults((r) => ({ ...r, [resume]: out.result }));
    if (!out.cached) setRemaining((n) => Math.max(0, n - 1));
  });

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Sparkles size={18} strokeWidth={1.75} aria-hidden />Optimize my résumé for this job
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} size="lg" title="Optimize your résumé for this job" footer={
        <>
          <Button variant="ghost" onClick={() => setOpen(false)}>Close</Button>
          {result ? null : (
            <Button onClick={run} disabled={pending || remaining <= 0} aria-busy={pending}>{pending ? "Checking your résumé" : "Check my résumé"}</Button>
          )}
        </>
      }>
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <label htmlFor="check-resume" className="text-meta font-bold">Résumé</label>
            <Select id="check-resume" options={resumes.map((r) => ({ value: r.id, label: r.name }))} value={resume}
              onChange={(v) => { if (v) { setResume(v); setError(null); } }} disabled={pending} />
            {resume === pick && pickWhy ? <p className="text-meta text-muted">Ocelot picked this one for the job: {pickWhy}.</p> : null}
          </div>

          {pending ? <Loading lines={4} /> : null}
          {!pending && result ? <CheckView result={result} /> : null}
          {!pending && !result ? <Intro remaining={remaining} /> : null}

          {error ? <p className="text-meta text-danger" role="alert">{error}</p> : null}

          <p className="border-t border-border pt-4 text-meta text-muted">
            To run the check, Ocelot sends this résumé&apos;s text and the job post to Anthropic, the company that makes the Claude AI.
            We save the result for you and never store the résumé text. Companies never see your checks. <Link href="/privacy#who" className="underline">Privacy</Link>
          </p>
        </div>
      </Modal>
    </>
  );
}

function Intro({ remaining }: { remaining: number }) {
  const left = remaining === 1 ? "1 check left today." : `${remaining} checks left today.`;
  return (
    <div className="flex flex-col gap-3 text-meta">
      <p className="text-body">See how well this résumé fits the job, which of the job&apos;s keywords it&apos;s missing, and lines you could reword.</p>
      <p className="text-muted">Suggestions only reword what your résumé already says. They never add jobs, skills or degrees you don&apos;t have. Read each one before you use it.</p>
      <p className="text-muted">{remaining > 0 ? left : "You've used today's checks. You can run more tomorrow."}</p>
    </div>
  );
}

export function CheckView({ result }: { result: CheckResult }) {
  const copy = async (line: string) => {
    try {
      await navigator.clipboard.writeText(line);
      toast("Copied");
    } catch {
      toast("Copying didn't work. Select the text and copy it.");
    }
  };
  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="check-score">
        <h3 id="check-score" className="sr-only">Match score</h3>
        <div className="flex flex-wrap items-baseline gap-3">
          <p className="text-section-sm font-bold">{result.score}<span className="text-body text-muted"> out of 100</span></p>
          <Tag tone={scoreTone(result.score)}>{scoreLabel(result.score)}</Tag>
        </div>
        <p className="mt-2 text-body">{result.reason}</p>
      </section>

      <section aria-labelledby="check-keywords">
        <h3 id="check-keywords" className="text-body font-bold">Keywords from the job</h3>
        {result.keywords.length ? (
          <>
            <p className="mt-1 text-meta text-muted">Add these only where they&apos;re true for you.</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {result.keywords.map((k) => (
                <li key={k.term} className="inline-flex items-center gap-2 border border-border px-3 py-1 text-meta rounded-[var(--radius-control)]">
                  {k.term}<Tag tone={k.status === "missing" ? "warning" : "info"}>{k.status === "missing" ? "Missing" : "Weak"}</Tag>
                </li>
              ))}
            </ul>
          </>
        ) : <p className="mt-1 text-meta">Your résumé already covers the job&apos;s main keywords.</p>}
      </section>

      <section aria-labelledby="check-rewrites">
        <h3 id="check-rewrites" className="text-body font-bold">Suggested rewrites</h3>
        {result.rewrites.length ? (
          <>
          <p className="mt-1 text-meta text-muted">These only reword lines already on your résumé. Read each one before you use it.</p>
          <ol className="mt-3 flex flex-col gap-3">
            {result.rewrites.map((w) => (
              <li key={w.original} className="flex flex-col gap-2 border border-border p-4 rounded-[var(--radius-card)]">
                <p className="text-meta text-muted"><span className="font-bold">Your line:</span> {w.original}</p>
                <p className="text-body"><span className="font-bold">Try:</span> {w.suggested}</p>
                {w.why ? <p className="text-meta text-muted">{w.why}</p> : null}
                <Button variant="outline" className="self-start" onClick={() => copy(w.suggested)} aria-label={`Copy: ${w.suggested}`}>
                  <Copy size={16} strokeWidth={1.75} aria-hidden />Copy
                </Button>
              </li>
            ))}
          </ol>
          </>
        ) : <p className="mt-1 text-meta">No lines to change. Your résumé already reads well for this job.</p>}
      </section>
    </div>
  );
}
