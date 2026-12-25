import { after, NextResponse, type NextRequest } from "next/server";
import { runAlerts, runDigests, runReminders } from "@/lib/cron";
import { checkCronToken } from "@/lib/cronToken";
import { roomLeft, runSources } from "@/lib/ats/sync";
import { nameBoards, runDiscovery } from "@/lib/ats/discover";
import { runLogos } from "@/lib/ats/logo";
import { makeRounds } from "@/lib/ats/rounds";
import { runTerms } from "@/lib/ats/terms";
import { createAdmin } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// What the last round of board work did, kept so the hourly note doesn't wipe it.
let lastRound = "";
const begin = makeRounds({
  names: () => nameBoards(), room: roomLeft, sync: (room) => runSources(room), find: (room) => runDiscovery(room), terms: runTerms, logos: () => runLogos(),
  async tidy() {
    const db = createAdmin();
    // A promotion can end with no change to the job, so the shown copy of each job is rechecked (036_search_speed.sql),
    // before the page counts.
    const { error: shownError } = await db.rpc("refresh_shown");
    if (shownError) console.error("cron shown copies failed", shownError);
    // Role and place pages read their job counts from a table.
    const { error: countError } = await db.rpc("refresh_seo_counts");
    if (countError) console.error("cron page counts failed", countError);
  },
  async report(done) {
    lastRound = done;
    console.log(done);
    await createAdmin().from("app_settings").update({ last_cron_result: done }).eq("id", true);
  },
});
// Starts a round after the answer has gone out, unless one is still going (one at a time on this machine).
function startBoards(): "started" | "running" {
  const round = begin();
  if (!round) return "running";
  after(round);
  return "started";
}

// Why a call is turned away, or null when it's the worker: its one-time pass from the database, or the older key made
// from the server secret. The public web app on the VPS sets CRON_DISABLED=1: this work happens on ocelot-jobs instead
// (deploy/ocelot-jobs).
async function refuse(req: NextRequest): Promise<NextResponse | null> {
  if (process.env.CRON_DISABLED === "1") return NextResponse.json({ error: "not here" }, { status: 404 });
  const header = req.headers.get("authorization") ?? "";
  const pass = header.replace(/^Bearer /, "");
  const allowed = checkCronToken(header, process.env.SUPABASE_SERVICE_ROLE_KEY)
    || (/^[0-9a-f]{32,128}$/.test(pass) && (await createAdmin().rpc("take_cron_pass", { p_token: pass })).data === true);
  return allowed ? null : NextResponse.json({ error: "not allowed" }, { status: 401 });
}

// The worker calls this every hour. Emails are queued before answering.
export async function POST(req: NextRequest) {
  const no = await refuse(req);
  if (no) return no;
  const out: Record<string, number | string> = {};
  for (const [name, run] of [["alerts", runAlerts], ["reminders", runReminders], ["digests", runDigests]] as const) {
    try { out[name] = await run(); } catch (e) {
      console.error(`cron ${name} failed`, e);
      out[name] = "failed";
    }
  }
  out.boards = startBoards();
  await createAdmin().from("app_settings").update({ last_cron_at: new Date().toISOString(), last_cron_result: [JSON.stringify(out), lastRound].filter(Boolean).join("; ") }).eq("id", true);
  return NextResponse.json(out);
}

// The worker calls this every minute in between, so board work never waits for the next hour. It sends no emails. An
// app from before this call answers 405, so the worker can be updated first.
export async function PUT(req: NextRequest) {
  return (await refuse(req)) ?? NextResponse.json({ boards: startBoards() });
}
