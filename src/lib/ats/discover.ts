import "server-only";
import { slugify } from "@/lib/jobs";
import { createAdmin } from "@/lib/supabase/server";
import { PROVIDERS, type Provider } from "./boards";
import { cleanCompanyName, sameCompany } from "./names";
import { toJob } from "./normalize";
import { COUNTRIES } from "@/lib/places";
import { laneOf, runLanes } from "./lanes";
import { pacer, RateLimited, Unreachable } from "./pace";
import { anyTitle, BOARD_MINUTES, getter, loadBoard, syncSource, type Room } from "./sync";
import { bambooCompany, type Read } from "./readers";

// Looks for companies' job boards by itself. Each name on the list is tried on every board type whose address is
// the company's name (or its known board) once a week; a board with jobs that pass the default filters becomes a
// source with the jobs just read, and the hourly sync brings in the rest. Boards found in the public web crawl (found_by "crawl") are checked once a month.

// New boards take every role from every country on the list (044_open_up.sql sets the same for the table).
const DEFAULT = { countries: COUNTRIES.map((c) => c.country_code), niche_only: false };
const ORDER: Provider[] = ["greenhouse", "lever", "ashby", "smartrecruiters", "recruitee", "workable", "bamboohr", "breezy", "rippling", "pinpoint", "teamtailor", "jazzhr"];

type Candidate = { slug: string; name: string; provider: string | null; board: string | null; found_by?: string; delayed_at?: string | null };

// Finds or makes the company for a board: an existing company with the same name, or a new one.
async function companyFor(name: string): Promise<string> {
  const db = createAdmin();
  // An agency's client is never matched by name: imported jobs must not land in an agency's hands.
  const { data: same } = await db.from("orgs").select("id").is("agency_id", null).ilike("name", name.replace(/[%_\\]/g, "\\$&")).limit(1).maybeSingle();
  if (same) return same.id;
  const base = slugify(name) || "company";
  const { data: taken } = await db.from("orgs").select("slug").like("slug", `${base}%`);
  const used = new Set((taken ?? []).map((t) => t.slug));
  let slug = base;
  for (let i = 2; used.has(slug); i++) slug = `${base}-${i}`;
  const { data, error } = await db.from("orgs").insert({ name: name.slice(0, 120), slug }).select("id").single();
  if (error || !data) throw error ?? new Error("company not saved");
  return data.id;
}

// Job pages opened to see whether a board has jobs for Ocelot. The next hourly sync opens the rest.
const LOOK = 12;

async function check(c: Candidate, fetchImpl: typeof fetch, room: Room): Promise<boolean> {
  const db = createAdmin();
  const tries: [Provider, string][] = c.provider && c.board ? [[c.provider as Provider, c.board]]
    : ORDER.flatMap((p) => (p === "smartrecruiters" ? [[p, c.slug], [p, c.slug[0].toUpperCase() + c.slug.slice(1)]] : [[p, c.slug]]) as [Provider, string][]);
  let found: { provider: Provider; board: string; read: Read } | null = null;
  // "Slow down" says nothing about the board: a known one is still due, behind those not tried yet (081_delayed_boards.sql).
  const later = async () => { await db.from("board_candidates").update({ delayed_at: new Date().toISOString() }).eq("slug", c.slug); return false; };
  for (const [p, b] of tries) {
    try {
      const read = await loadBoard(p, b, fetchImpl, anyTitle, { maxNew: LOOK, look: true });
      if (c.provider) pacer.reached(laneOf(c));
      const { jobs, company } = read;
      if (!jobs.length && read.limited && c.provider) return await later();
      if (!jobs.length) continue;
      // A board under this name that belongs to someone else ("wise" is Wise Benefits): keep looking. A board
      // found in the crawl is its own company.
      if (c.found_by !== "crawl" && company && !sameCompany(c.name, cleanCompanyName(company))) continue;
      // Remember the board, so next week's check is one request.
      await db.from("board_candidates").update({ provider: p, board: b }).eq("slug", c.slug);
      if (jobs.some((j) => "job" in toJob(j, DEFAULT))) found = { provider: p, board: b, read };
      break;
    } catch (e) {
      if (e instanceof RateLimited && c.provider) return await later();
      // A known board that can't be reached keeps its place while its system is down. On its own, it gets one more try.
      if (e instanceof Unreachable && c.provider) {
        if (pacer.unreachable(laneOf(c), c.board ?? "") || !c.delayed_at) return await later();
      } else if (c.provider) pacer.reached(laneOf(c));
      // Any other error: no board here.
    }
  }
  await db.from("board_candidates").update({ checked_at: new Date().toISOString(), delayed_at: null }).eq("slug", c.slug);
  if (!found) return false;
  // ADP never says whose board it is. When its jobs don't make that clear either, the board is left out, since a person
  // can still add it under the right name (Admin → Job boards).
  if (found.provider === "adp" && !found.read.company) return false;

  const { data: had } = await db.from("job_sources").select("id").eq("provider", found.provider).ilike("board", found.board).maybeSingle();
  if (had) {
    await db.from("board_candidates").update({ source_id: had.id }).eq("slug", c.slug);
    return false;
  }
  const org = await companyFor(cleanCompanyName(found.read.company ?? c.name));
  const { data: src, error } = await db.from("job_sources")
    .insert({ org_id: org, provider: found.provider, board: found.board, ...DEFAULT, sync_hours: c.found_by === "crawl" ? 24 : 6 }).select("*").single();
  if (error || !src) return false;
  await db.from("board_candidates").update({ source_id: src.id }).eq("slug", c.slug);
  try { await syncSource(src, { fetchImpl, room, read: found.read }); } catch (e) { console.error(`first sync ${PROVIDERS[found.provider].name} ${found.board} failed`, e); }
  return true;
}

// Boards filed under "BambooHR" because their page didn't say whose they are (079_company_names_and_sites.sql) go to the
// company they belong to. Runs before the sync, so no board is moved while its jobs are being written.
export async function nameBoards(fetchImpl: typeof fetch = fetch, budgetMs = 5 * 60_000): Promise<number> {
  const db = createAdmin();
  const { data, error } = await db.rpc("unnamed_boards", { p_limit: 1000 });
  if (error) throw error;
  const queue = [...data], get = getter("bamboohr", fetchImpl), stopAt = Date.now() + budgetMs;
  let moved = 0, limited = false;
  // Two boards of one company at the same moment would each make the company, so names are saved one at a time.
  let saving: Promise<unknown> = Promise.resolve();
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let b = queue.shift(); b && !limited && Date.now() < stopAt; b = queue.shift()) {
      const { source_id, board } = b;
      try {
        const name = await bambooCompany(board, get);
        if (!name) continue;
        const mine = saving.then(async () => {
          const { error: e } = await db.rpc("move_board", { p_source: source_id, p_org: await companyFor(cleanCompanyName(name)) });
          if (e) throw e;
          moved++;
        });
        saving = mine.catch(() => {});
        await mine;
      } catch (e) {
        if (e instanceof RateLimited) limited = true;
        else console.error(`naming bamboohr/${board} failed`, e);
      }
    }
  }));
  return moved;
}

// One round: names and boards never looked at first, eight at a time and the systems taking turns (lanes.ts). It
// runs beside the sync for the same 55 minutes, and both keep to one pace per system (pace.ts).
export async function runDiscovery(room: Room, fetchImpl: typeof fetch = fetch, budgetMs = BOARD_MINUTES * 60_000): Promise<number> {
  const db = createAdmin();
  let added = 0;
  await runLanes({
    refill: async (skip) => {
      // Imported jobs at the cap: no new boards this hour (the boards already added keep syncing).
      if (room.left <= 0) return [];
      const { data, error } = await db.rpc("due_candidates", { p_limit: 1000, p_skip: skip });
      if (error) throw error;
      return data ?? [];
    },
    idOf: (c) => c.slug, paused: pacer.paused, stopAt: Date.now() + budgetMs, workers: 8,
    work: async (c) => {
      if (room.left <= 0) return;
      try { if (await check(c, fetchImpl, room)) added++; } catch (e) { console.error(`discovery ${c.slug} failed`, e); }
    },
  });
  return added;
}
