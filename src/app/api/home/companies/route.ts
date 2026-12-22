import { NextResponse, type NextRequest } from "next/server";
import { companiesLike } from "@/lib/home/data";

// Company names while someone types in the tool lookup. Answered from the list of companies hiring, kept in memory.
export async function GET(req: NextRequest) {
  const found = await companiesLike((req.nextUrl.searchParams.get("q") ?? "").slice(0, 60));
  return NextResponse.json(found, { headers: { "Cache-Control": "public, max-age=300" } });
}
