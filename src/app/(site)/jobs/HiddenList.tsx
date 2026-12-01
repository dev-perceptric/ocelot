"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "@/components/Toast";
import { Button } from "@/components/ui";
import { unhideCompany, unhideJob } from "./actions";

// The Hidden tab on Find jobs (docs/m9-job-search.md, part 2): what the person hid, each with Show again.
export function HiddenList({ jobs, companies }: { jobs: { id: string; title: string; company: string; slug: string }[]; companies: { id: string; name: string }[] }) {
  const router = useRouter();
  const [gone, setGone] = useState<string[]>([]);
  const show = async (id: string, what: "job" | "company") => {
    setGone((g) => [...g, id]);
    const r = what === "job" ? await unhideJob(id) : await unhideCompany(id);
    if (!r.ok) { setGone((g) => g.filter((x) => x !== id)); return toast(r.message ?? "That didn't work. Try again."); }
    toast(what === "job" ? "This job shows again" : "This company's jobs show again");
    router.refresh();
  };
  const cs = companies.filter((c) => !gone.includes(c.id));
  const js = jobs.filter((j) => !gone.includes(j.id));
  if (!cs.length && !js.length) {
    return <p className="mt-4 border border-border bg-surface p-8 text-body text-muted rounded-[var(--radius-card)]">Nothing hidden. Use the &quot;…&quot; menu on a job to hide it or its company.</p>;
  }
  const row = "flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3 first:border-t-0";
  return (
    <ul className="mt-4 border border-border bg-surface rounded-[var(--radius-card)]">
      {cs.map((c) => (
        <li key={c.id} className={row}>
          <span><span className="font-bold">All jobs from {c.name}</span><br /><span className="text-meta text-muted">Company hidden</span></span>
          <Button variant="outline" className="min-h-10 px-3 text-meta" onClick={() => show(c.id, "company")}>Show again</Button>
        </li>
      ))}
      {js.map((j) => (
        <li key={j.id} className={row}>
          <span><Link href={`/jobs/${j.slug}`} className="font-bold hover:underline">{j.title}</Link><br /><span className="text-meta text-muted">{j.company}</span></span>
          <Button variant="outline" className="min-h-10 px-3 text-meta" onClick={() => show(j.id, "job")}>Show again</Button>
        </li>
      ))}
    </ul>
  );
}
