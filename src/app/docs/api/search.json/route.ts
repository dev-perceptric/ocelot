import { searchList } from "@/lib/apiDocs/content";

// What the docs' search box looks through (src/components/docs/DocsNav.tsx).
export const dynamic = "force-static";
export const GET = () => Response.json(searchList(), { headers: { "X-Robots-Tag": "noindex" } });
