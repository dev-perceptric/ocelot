import { NextResponse } from "next/server";
import { mentions } from "@/lib/home/data";
import { TOOLS, TOPICS } from "@/lib/home/signals";
import { searchJobs } from "@/lib/queries";

// The three numbers in the Data menu, asked for when it's first opened: live jobs, and how many times a live post names
// one of the tools or topics (each post counts once per tool or topic).
export async function GET() {
  const [{ total }, n] = await Promise.all([searchJobs({}, 1), mentions()]);
  const sum = (names: string[]) => names.reduce((a, x) => a + (n[x] ?? 0), 0);
  const counts = { jobs: total, tools: sum(TOOLS.map((t) => t.name)), topics: sum(TOPICS) };
  return NextResponse.json(counts, { headers: { "Cache-Control": Object.values(counts).every(Boolean) ? "public, max-age=600" : "no-store" } });
}
