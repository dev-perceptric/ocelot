import { allText } from "@/lib/apiDocs/content";

// Every page of the docs in one text file, for AI assistants.
export const dynamic = "force-static";
export const GET = () => new Response(allText(), { headers: { "Content-Type": "text/plain; charset=utf-8", "Access-Control-Allow-Origin": "*", "X-Robots-Tag": "noindex" } });
