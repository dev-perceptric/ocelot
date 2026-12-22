import { NextResponse, type NextRequest } from "next/server";
import { companyStack } from "@/lib/home/data";

// The tools one company names in its live job posts, for the lookup on /data/tech-stack. Public job posts only, and only
// for companies on the hiring list.
export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get("company") ?? "";
  const stack = /^[a-z0-9-]{1,120}$/.test(slug) ? await companyStack(slug) : null;
  if (stack === null) return NextResponse.json({ error: "unknown company" }, { status: 404 });
  if (!stack) return NextResponse.json({ error: "try again" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  return NextResponse.json(stack, { headers: { "Cache-Control": "public, max-age=300" } });
}
