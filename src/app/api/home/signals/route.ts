import { NextResponse, type NextRequest } from "next/server";
import { signalsFor } from "@/lib/home/data";
import { pickByKey } from "@/lib/home/signals";

// The "Find companies" panel on the home page asks for one of its own searches here. Only the picks on the page's list
// are answered, so this can't be used to run other searches.
export async function GET(req: NextRequest) {
  const pick = pickByKey(req.nextUrl.searchParams.get("pick"));
  if (!pick) return NextResponse.json({ error: "unknown pick" }, { status: 404 });
  const found = await signalsFor(pick);
  return NextResponse.json(found, { headers: { "Cache-Control": found.rows.length ? "public, max-age=300" : "no-store" } });
}
