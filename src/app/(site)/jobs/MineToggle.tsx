"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

// "Use my profile" on Find jobs (docs/m9-job-search.md, part 1): adds the person's job matches to the search, each part
// as a chip they can take out. With no matches set yet, a link to set them up.
export function MineToggle({ on, href, chips, setup }: { on: boolean; href: string; chips: { label: string; href: string }[]; setup: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  if (setup) return <Link href="/app" className="inline-flex min-h-10 items-center text-meta font-bold underline">Set up job matches</Link>;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" role="switch" aria-checked={on} aria-busy={pending} onClick={() => start(() => router.push(href, { scroll: false }))}
        className="inline-flex min-h-10 items-center gap-2 text-meta font-bold">
        <span aria-hidden className={`relative h-6 w-10 rounded-full transition-colors duration-150 ${on ? "bg-ink" : "bg-border"}`}>
          <span className={`absolute top-[3px] size-[18px] rounded-full transition-all duration-150 ${on ? "left-[19px] bg-brand" : "left-[3px] bg-surface"}`} />
        </span>
        Use my profile
      </button>
      {on ? chips.map((c) => (
        <Link key={c.label} href={c.href} scroll={false} aria-label={`Take out ${c.label}`}
          className="inline-flex items-center gap-1 border border-ink bg-surface px-2 py-1 text-meta font-bold rounded-full hover:bg-canvas">
          {c.label} <span aria-hidden>×</span>
        </Link>
      )) : null}
    </div>
  );
}
