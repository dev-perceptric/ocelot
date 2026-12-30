import type { Metadata } from "next";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PostCard } from "@/components/blog/Cards";
import { Contents } from "@/components/blog/Contents";
import { Door, PostBody } from "@/components/blog/PostBody";
import { allPosts, cardOf, livePosts, longDate, postData, TOPICS } from "@/lib/blog";
import { SITE_URL } from "@/lib/env";

// Every post is made when the site is built, and checked again every 5 minutes. One that's still waiting for its time answers "not found".
export const revalidate = 300;
export const dynamicParams = false;
export const generateStaticParams = () => allPosts().map((p) => ({ slug: p.slug }));

type Props = { params: Promise<{ slug: string }> };
const find = async (params: Props["params"]) => { const { slug } = await params; return livePosts().find((p) => p.slug === slug); };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await find(params);
  if (!post) return {};
  return {
    title: { absolute: post.seo }, description: post.description, alternates: { canonical: `/blog/${post.slug}` },
    openGraph: { siteName: "Ocelot", type: "article", title: post.title, description: post.description, url: `/blog/${post.slug}`, publishedTime: post.publish, modifiedTime: post.updated, images: [{ url: `/blog/${post.slug}.jpg`, width: 1200, height: 630, alt: post.alt }] },
    twitter: { card: "summary_large_image", images: [`/blog/${post.slug}.jpg`] },
  };
}

export default async function BlogPost({ params }: Props) {
  const post = await find(params);
  if (!post) notFound();
  const heads = post.blocks.flatMap((b) => (b.kind === "heading" && (b.level === 2 || /^\d+\. /.test(b.text)) ? [{ id: b.id, text: b.text, sub: b.level === 3 }] : []));
  const others = livePosts().filter((p) => p.slug !== post.slug);
  const more = [...post.related.flatMap((s) => others.filter((p) => p.slug === s)), ...others.filter((p) => !post.related.includes(p.slug)).sort((a, b) => Number(b.topic === post.topic) - Number(a.topic === post.topic))].slice(0, 3);
  const json = JSON.stringify({ "@context": "https://schema.org", "@graph": postData(post, SITE_URL) }).replace(/</g, "\\u003c");
  return (
    <div className="mx-auto max-w-[1200px] px-5 pb-20 pt-8 md:px-8 md:pt-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-meta text-muted"><Link href="/blog" className="hover:text-ink hover:underline">Blog</Link><ChevronRight size={14} aria-hidden /><span>{TOPICS[post.topic]}</span></nav>
      <header className="mt-6 grid gap-x-12 gap-y-6 md:mt-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-end">
        <h1 className="text-[36px] font-black leading-[42px] md:text-[56px] md:leading-[62px]">{post.title}</h1>
        <div>
          <p className="text-[18px] leading-7">{post.lead}</p>
          <p className="mt-4 text-meta text-muted">By the Ocelot team<br />Updated {longDate(post.updated)} · {post.minutes} min read</p>
        </div>
      </header>
      {/* eslint-disable-next-line @next/next/no-img-element -- drawn at the right size by scripts/blog-covers */}
      <img src={`/blog/${post.slug}.webp`} alt={post.alt} width={1800} height={945} fetchPriority="high" className="mt-8 block h-auto w-full border border-line object-cover rounded-[var(--radius-card)] md:mt-10 md:aspect-[21/9]" />
      <div className="mt-8 gap-x-14 lg:mt-14 lg:grid lg:grid-cols-[240px_minmax(0,740px)] lg:justify-between xl:grid-cols-[250px_minmax(0,760px)]">
        <div><Contents heads={heads} /></div>
        <article className="min-w-0 font-[family-name:var(--font-editorial)] text-[18px] leading-[30px] [&_strong]:font-[family-name:var(--font-ui)]">
          <PostBody post={post} />
          <Door topic={post.topic} />
        </article>
      </div>
      {more.length ? (
        <section className="mt-20 border-t border-border pt-12">
          <h2 className="text-section-sm font-black md:text-section">Keep reading</h2>
          <ul className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">{more.map((p) => <li key={p.slug}><PostCard card={cardOf(p)} /></li>)}</ul>
        </section>
      ) : null}
    </div>
  );
}
