import Link from "next/link";
import type { Card } from "@/lib/blog";

const Note = ({ children }: { children: React.ReactNode }) => <span className="bg-canvas px-2 py-1 text-label font-bold rounded-[var(--radius-control)]">{children}</span>;

export function PostCard({ card, big = false }: { card: Card; big?: boolean }) {
  return (
    <article className={`group relative flex h-full flex-col overflow-hidden border border-border bg-surface p-2 rounded-[var(--radius-card)] hover:border-ink ${big ? "md:flex-row" : ""}`}>
      <div className={`shrink-0 overflow-hidden bg-canvas rounded-[var(--radius-control)] ${big ? "md:w-[56%]" : ""}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- drawn at the right size by scripts/blog-covers */}
        <img src={`/blog/${card.slug}.webp`} alt={card.alt} width={1800} height={945} loading={big ? "eager" : "lazy"} className="block h-auto w-full" />
      </div>
      <div className={`flex flex-1 flex-col p-4 ${big ? "md:justify-center md:p-9" : ""}`}>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-meta text-muted">{big ? <span className="bg-brand px-2 py-0.5 text-label font-bold text-ink rounded-[var(--radius-control)]">Latest</span> : null}{card.date}<span aria-hidden>·</span>{card.minutes} min read</p>
        <h2 className={`mt-3 font-black ${big ? "text-[26px] leading-[32px] md:text-[32px] md:leading-[40px]" : "text-card"}`}><Link href={`/blog/${card.slug}`} className="after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4">{card.title}</Link></h2>
        <p className={`mt-3 text-muted ${big ? "" : "line-clamp-3"}`}>{card.description}</p>
        <p className="mt-auto flex flex-wrap gap-2 pt-5"><Note>{card.kind}</Note>{card.tools ? <Note>{card.tools} tools</Note> : null}</p>
      </div>
    </article>
  );
}
