import { after, NextResponse, type NextRequest } from "next/server";
import { runAlerts, runDigests, runReminders } from "@/lib/cron";
import { checkCronToken } from "@/lib/cronToken";
import { roomLeft, runSources } from "@/lib/ats/sync";
import { nameBoards, runDiscovery } from "@/lib/ats/discover";
import { runLogos } from "@/lib/ats/logo";
import { runTerms } from "@/lib/ats/terms";
import { createAdmin } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// One board run at a time on this machine; a run that's still going makes the next call skip boards.
let boardsBusy = false;

// The worker calls this every hour with its key. Emails are queued before answering. Job boards (sync
// and discovery together, then logos) and what posts say about companies run after the answer, for up to about 50 minutes, so the worker's call stays short.
export async function POST(req: NextRequest) {
  // The public web app on the VPS sets CRON_DISABLED=1: the hourly run happens on ocelot-jobs instead (deploy/ocelot-jobs).
  if (process.env.CRON_DISABLED === "1") return NextResponse.json({ error: "not here" }, { status: 404 });
  // The worker's one-time pass from the database, or the older key made from the server secret.
  const header = req.headers.get("authorization") ?? "";
  const pass = header.replace(/^Bearer /, "");
  const db = createAdmin();
  const allowed = checkCronToken(header, process.env.SUPABASE_SERVICE_ROLE_KEY)
    || (/^[0-9a-f]{32,128}$/.test(pass) && (await db.rpc("take_cron_pass", { p_token: pass })).data === true);
  if (!allowed) return NextResponse.json({ error: "not allowed" }, { status: 401 });
  const out: Record<string, number | string> = {};
  for (const [name, run] of [["alerts", runAlerts], ["reminders", runReminders], ["digests", runDigests]] as const) {
    try { out[name] = await run(); } catch (e) {
      console.error(`cron ${name} failed`, e);
      out[name] = "failed";
    }
  }
  if (boardsBusy) out.boards = "busy";
  else {
    boardsBusy = true;
    out.boards = "started";
    after(async () => {
      try {
        // First, because a long board run would leave no time for it (up to 4 minutes, less once each word had its turn today).
        const terms = await runTerms().catch((e) => { console.error("cron terms failed", e); return -1; });
        const named = await nameBoards().catch((e) => { console.error("cron board names failed", e); return -1; });
        // Sync and discovery share the space left under the cap. If it can't be read, nothing new comes in this hour.
        const room = await roomLeft().catch((e) => { console.error("cron cap failed", e); return { left: 0 }; });
        const [synced, found] = await Promise.all([
          runSources(room).catch((e) => { console.error("cron sources failed", e); return -1; }),
          runDiscovery(room).catch((e) => { console.error("cron discovery failed", e); return -1; }),
        ]);
        const logos = await runLogos().catch((e) => { console.error("cron logos failed", e); return -1; });
        // A promotion can end with no change to the job, so the shown copy of each job is rechecked once an hour
        // (036_search_speed.sql), before the page counts.
        const { error: shownError } = await db.rpc("refresh_shown");
        if (shownError) console.error("cron shown copies failed", shownError);
        // Role and place pages read their job counts from a table; count once an hour.
        const { error: countError } = await db.rpc("refresh_seo_counts");
        if (countError) console.error("cron page counts failed", countError);
        const done = `boards: ${synced} synced, ${found} found, ${logos} logos, ${terms} words, ${named} named`;
        console.log(done);
        await db.from("app_settings").update({ last_cron_result: `${JSON.stringify(out)}; ${done}` }).eq("id", true);
      } finally {
        boardsBusy = false;
      }
    });
  }
  await db.from("app_settings").update({ last_cron_at: new Date().toISOString(), last_cron_result: JSON.stringify(out) }).eq("id", true);
  return NextResponse.json(out);
}
