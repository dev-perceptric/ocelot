import type { Metadata } from "next";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Body } from "@/components/docs/Body";
import { readPage } from "@/lib/apiDocs/content";
import { PAGES, pageAt, pathOf, textPathOf } from "@/lib/apiDocs/pages";

// Every page of the docs is made ahead of time. It's checked again every 5 minutes, for the note about who can make a key.
export const revalidate = 300;
export const dynamicParams = false;
export const generateStaticParams = () => PAGES.map((p) => ({ slug: p.slug ? [p.slug] : [] }));

type Props = { params: Promise<{ slug?: string[] }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = pageAt((await params).slug?.join("/") ?? "");
  if (!page) return {};
  const title = page.slug ? `${page.title} | Ocelot API docs` : "API docs for live jobs and company data | Ocelot";
  return { title: { absolute: title }, description: page.about, alternates: { canonical: pathOf(page.slug), types: { "text/markdown": textPathOf(page.slug) } } };
}

export default async function DocsPage({ params }: Props) {
  const page = pageAt((await params).slug?.join("/") ?? "");
  if (!page) notFound();
  const blocks = readPage(page), at = PAGES.indexOf(page), before = PAGES[at - 1], after = PAGES[at + 1];
  const heads = blocks.flatMap((b) => (b.kind === "heading" && b.level === 2 ? [{ id: b.id, text: b.text }] : b.kind === "part" && b.name === "problems" ? [{ id: "errors", text: "Errors" }] : []));
  const text = <a href={textPathOf(page.slug)} className="inline-flex min-h-11 items-center text-muted underline underline-offset-2 hover:text-ink">View as text</a>;
  return (
    <div className="grid min-w-0 gap-x-9 xl:grid-cols-[minmax(0,1fr)_190px]">
      <article className="min-w-0 max-w-[720px] py-8">
        <h1 className="text-title font-bold md:text-[36px] md:leading-[44px]">{page.title}</h1>
        <Body page={page} blocks={blocks} />
        <nav aria-label="Next and previous page" className="mt-14 grid gap-3 border-t border-border pt-6 sm:grid-cols-2">
          {before ? <Link href={pathOf(before.slug)} prefetch={false} className="flex items-center gap-3 border border-border p-4 hover:bg-canvas rounded-[var(--radius-card)]"><ArrowLeft size={18} aria-hidden className="shrink-0" /><span><span className="block text-meta text-muted">Previous</span><b>{before.title}</b></span></Link> : null}
          {after ? <Link href={pathOf(after.slug)} prefetch={false} className="flex items-center justify-end gap-3 border border-border p-4 text-right hover:bg-canvas rounded-[var(--radius-card)] sm:col-start-2"><span><span className="block text-meta text-muted">Next</span><b>{after.title}</b></span><ArrowRight size={18} aria-hidden className="shrink-0" /></Link> : null}
        </nav>
        <p className="mt-4 text-meta xl:hidden">{text}</p>
      </article>
      <aside className="hidden text-meta xl:block">
        <div className="sticky top-0 max-h-screen overflow-y-auto py-10">
          {heads.length > 1 ? (
            <nav aria-label="On this page">
              <h2 className="font-bold">On this page</h2>
              <ul className="mt-2 border-l border-border">{heads.map((h) => <li key={h.id}><a href={`#${h.id}`} className="block py-1.5 pl-3 text-muted hover:text-ink hover:underline">{h.text}</a></li>)}</ul>
            </nav>
          ) : null}
          <p className="mt-3">{text}</p>
        </div>
      </aside>
    </div>
  );
}
