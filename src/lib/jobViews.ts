import "server-only";
import { headers } from "next/headers";
import { isBot } from "@/lib/hiringOverview";
import { createAdmin } from "@/lib/supabase/server";

// One more view on a job's count for today (docs/m10-hiring.md, part 1). Counts only, never who: visitors and
// signed-in people alike. Crawlers are skipped. A failed count never breaks the page.
export async function countView(jobId: string): Promise<void> {
  try {
    if (isBot((await headers()).get("user-agent"))) return;
    await createAdmin().rpc("count_job_view", { p_job: jobId });
  } catch (e) {
    console.error("job view not counted", e);
  }
}
