import { textOf } from "@/lib/apiDocs/content";
import { PAGES } from "@/lib/apiDocs/pages";

// One page of the docs as plain text, at /docs/api/<page>.md (next.config.ts). The first page is overview.md.
export const dynamic = "force-static";
export const dynamicParams = false;
const nameOf = (slug: string) => slug || "overview";
export const generateStaticParams = () => PAGES.map((p) => ({ slug: nameOf(p.slug) }));

export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params, page = PAGES.find((p) => nameOf(p.slug) === slug);
  if (!page) return new Response("There's no page with that name.", { status: 404 });
  return new Response(textOf(page), { headers: { "Content-Type": "text/markdown; charset=utf-8", "Access-Control-Allow-Origin": "*", "X-Robots-Tag": "noindex" } });
}
