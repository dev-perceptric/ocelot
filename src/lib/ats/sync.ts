import "server-only";
import { createHash } from "node:crypto";
import { createAdmin } from "@/lib/supabase/server";
import { detailUrl, feedCompany, feedUrl, isClassic, nextPageUrl, parseDetail, parseFeed, type Provider, type RawJob } from "./boards";
import { guessRole, importedSlug, toJob } from "./normalize";
import { laneOf, runLanes } from "./lanes";
import { Blocked, Down, isSecurityCheck, paceKey, pacer, RateLimited, Unreachable } from "./pace";
import { goneFrom, recheckNow, savedRef, type Live } from "./plan";
import type { Room } from "./rounds";
import { openJobs, READERS, type Get, type Read, type ReadOpts } from "./readers";

// Keeps one company's Ocelot jobs in step with its job board. New jobs go live, changed ones update, and jobs
// that left the board close. A board that fails to load changes nothing and records the error.
//
// Nothing is read twice without a reason (docs/m15-full-job-sync.md): a feed that hasn't changed stops at its
// fingerprint, and boards that need a page opened per job open only new jobs, plus each saved one every two weeks.

type Source = { id: string; org_id: string; provider: string; board: string; countries: string[]; niche_only: boolean; sync_hours: number; last_synced_at: string | null; feed_hash: string | null; refused: string[]; last_imported: number | null };
export type SyncResult = { seen: number; imported: number; added: number; updated: number; closed: number };
// How many more jobs fit under the cap (app_settings.max_imported_jobs), shared by every board in a run.
export type { Room } from "./rounds";

const TEST_BASE = process.env.ATS_TEST_URL;
const LIVE_DAYS = 30;
const HOUR = 3_600_000;
// Jobs added or closed in one database call: a big board in one call could run past the time limit (057_search_300k.sql).
const WRITE_BATCH = 200;
// Rows asked for by id or address in one call, so the web address stays short, and the most rows one answer holds.
const ASK_BATCH = 100, PAGE = 1000;
// New jobs opened on one board in one sync. A board with more comes back an hour later for the next ones.
const OPEN_NEW = 500, MORE_LEFT = 20, COME_BACK_HOURS = 1;
// Change this when jobs are read from feeds in a new way, so unchanged feeds are read again once.
const READ_VERSION = 2;

const chunks = <T,>(list: T[], size: number) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));
const sha1 = (v: unknown) => createHash("sha1").update(JSON.stringify(v)).digest("hex");
// Boards that need a page opened for each job's text.
export const opensPages = (p: Provider) => !["greenhouse", "lever", "ashby", "recruitee", "workable", "pinpoint", "teamtailor", "personio"].includes(p);

// Saves that a system blocks Ocelot, so its boards aren't due for a week (082_blocked_lanes.sql).
async function saveBlocked(lane: string) {
  const { error } = await createAdmin().from("blocked_lanes").upsert({ lane, blocked_at: new Date().toISOString() });
  if (error) console.error(`blocked ${lane} not saved`, error);
  else console.error(`boards: ${lane} is blocking Ocelot with a security check, left alone for a week`);
}
// One request to a job board, in its system's turn. "Slow down" is tried again at the new pace, a few times; a system
// that asks for a browser is left alone. `real`: the board's own address, when a test sends the request elsewhere.
async function ask(provider: string, url: string, init: RequestInit, fetchImpl: typeof fetch, real = url): Promise<Response> {
  const key = paceKey(provider, real);
  for (let tries = TEST_BASE ? 3 : 0; ; tries++) {
    const started = TEST_BASE ? 0 : await pacer.turn(key);
    const res = await fetchImpl(url, { ...init, signal: AbortSignal.timeout(20_000) }).catch((cause) => { throw new Unreachable(provider, { cause }); });
    // Out of service: the system's front door answers, but nothing behind it does.
    if ([502, 503, 504].includes(res.status) && !isSecurityCheck(res.headers)) {
      await res.body?.cancel();
      throw new Unreachable(provider, { cause: res.status });
    }
    const check = isSecurityCheck(res.headers);
    if (check && pacer.securityCheck(key, new URL(real).host)) {
      await res.body?.cancel();
      await saveBlocked(key);
      throw new Blocked(provider);
    }
    if (res.status === 429) {
      await res.body?.cancel();
      if (!TEST_BASE) pacer.slowDown(key, res.headers.get("retry-after"), started);
      if (tries >= 3) throw new RateLimited(provider);
      continue;
    }
    if (!check) pacer.fine(key);
    if (res.status === 404) throw new Error("This board wasn't found. Check the link.");
    if (!res.ok) throw new Error(`The board answered ${res.status}. Try again later.`);
    return res;
  }
}
const AGENT = "Ocelot job sync (joinocelot.com)";

// Boards read through several calls. Tests send every address to the local stand-in (/web/<host>/<path>).
export function getter(provider: Provider, fetchImpl: typeof fetch): Get {
  return async (url, init) => {
    const u = new URL(url);
    const res = await ask(provider, TEST_BASE ? `${TEST_BASE.replace(/\/$/, "")}/web/${u.host}${u.pathname}${u.search}` : url, {
      method: init?.post ? "POST" : "GET",
      body: init?.post ? JSON.stringify(init.post) : undefined,
      headers: { Accept: init?.text ? "text/html,application/xml,*/*" : "application/json", "User-Agent": AGENT, ...(init?.post ? { "Content-Type": "application/json" } : {}) },
    }, fetchImpl, url);
    return init?.text ? res.text() : res.json();
  };
}

// Titles Ocelot imports: marketing, sales and customer success, unless a board takes every role.
export const ourTitle = (title: string) => Boolean(guessRole(title).category);
export const anyTitle = () => true;

// Everything on a board, following its pages, plus the company name when the feed gives one. `need` says which jobs to
// open on boards that need a page per job (every job without it).
export async function loadBoard(provider: Provider, board: string, fetchImpl: typeof fetch = fetch, wanted: (title: string) => boolean = anyTitle, opts: Pick<ReadOpts, "need" | "maxNew" | "name" | "look"> = {}): Promise<Read> {
  if (!isClassic(provider)) return READERS[provider](board, { get: getter(provider, fetchImpl), wanted, all: wanted === anyTitle, ...opts });
  const json = async (url: string) => (await ask(provider, url, { headers: { Accept: "application/json", "User-Agent": AGENT } }, fetchImpl)).json();
  let url: string | null = feedUrl(provider, board, TEST_BASE);
  const list: RawJob[] = [];
  let company: string | null = null;
  while (url) {
    const page = await json(url);
    company ??= feedCompany(provider, page);
    list.push(...parseFeed(provider, page));
    url = nextPageUrl(provider, board, page, TEST_BASE);
  }
  // Some boards list one job once per location under the same id: keep the first.
  const jobs = [...new Map(list.filter((j) => wanted(j.title)).reverse().map((j) => [j.externalId, { ...j, ref: j.externalId }])).values()].reverse();
  if (!opensPages(provider)) return { jobs, company, listed: jobs.map((j) => j.externalId), complete: true, waiting: [], blank: [] };
  // SmartRecruiters lists jobs without their text.
  const read = await openJobs(jobs, (j) => j.externalId, async (j) => {
    const d = parseDetail(provider, await json(detailUrl(provider, board, j.externalId, TEST_BASE)!));
    return { ...j, html: d.html, applyUrl: d.applyUrl ?? j.applyUrl };
  }, opts);
  return { ...read, complete: true, company };
}

const COLUMNS = "id, external_id, status, source_hash, expires_at, apply_url, posted_at";
type Saved = Live & { source_hash: string | null; expires_at: string | null; posted_at: string | null };

// A source's jobs that a sync compares with the board: the live ones, and those a person took down here, which stay
// down. In pages, because one answer holds 1,000 rows at most.
async function savedJobs(db: ReturnType<typeof createAdmin>, src: Source, blankText = false): Promise<Saved[]> {
  const out: Saved[] = [];
  for (let from = 0; ; from += PAGE) {
    let q = db.from("jobs").select(COLUMNS).eq("source_id", src.id).or("status.in.(published,suspended),closed_by_company.eq.true");
    if (blankText) q = q.eq("description", "");
    const { data, error } = await q.order("id").range(from, from + PAGE - 1);
    if (error) throw error;
    out.push(...data.map((j) => ({ ...j, ref: savedRef(src.provider, j) })));
    if (data.length < PAGE) return out;
  }
}

// `read`: a new board as discovery just read it, so it isn't fetched twice. Discovery opens only a few of its jobs; the
// board is due again at once, and the hourly run opens the rest. `openNew`: new job pages opened now.
export async function syncSource(src: Source, { fetchImpl = fetch, room = { left: Infinity }, read: had, openNew = OPEN_NEW }: { fetchImpl?: typeof fetch; room?: Room; read?: Read; openNew?: number } = {}): Promise<SyncResult> {
  const db = createAdmin();
  const provider = src.provider as Provider;
  const now = new Date();
  const until = new Date(now.getTime() + LIVE_DAYS * 24 * HOUR).toISOString();
  const soon = new Date(now.getTime() + (LIVE_DAYS - 10) * 24 * HOUR).toISOString();
  // Live jobs still on the board stay live another 30 days; topped up when fewer than 20 are left.
  const topUp = async (ids?: string[]) => {
    for (const some of ids ? chunks(ids, ASK_BATCH) : [null]) {
      const q = db.from("jobs").update({ expires_at: until }).eq("source_id", src.id).eq("status", "published").lt("expires_at", soon);
      const { error } = await (some ? q.in("id", some) : q);
      if (error) throw error;
    }
  };
  const save = async (values: { last_synced_at?: string; last_error?: string | null; last_seen?: number; last_imported?: number; feed_hash?: string | null; refused?: string[] }) => {
    const { error } = await db.from("job_sources").update({ ...values, delayed_at: null }).eq("id", src.id);
    if (error) throw error;
  };
  try {
    const wanted = src.niche_only ? ourTitle : anyTitle;
    const opens = opensPages(provider);
    let saved: Saved[] | null = null;
    let read = had ?? null;
    const refused = new Set(src.refused);
    if (opens && !had) {
      saved = await savedJobs(db, src);
      // A SmartRecruiters job saved without its text is opened as if it were new.
      const noText = new Set(provider === "smartrecruiters" ? (await savedJobs(db, src, true)).map((j) => j.ref) : []);
      const known = new Set(saved.map((j) => j.ref).filter((r) => !noText.has(r)));
      read = await loadBoard(provider, src.board, fetchImpl, wanted, {
        name: false, maxNew: Math.max(0, Math.min(openNew, room.left)),
        need: (ref) => (!known.has(ref) && !refused.has(ref) ? "new" : recheckNow(ref, now.getTime(), src.sync_hours) ? "again" : "no"),
      });
    }
    read ??= await loadBoard(provider, src.board, fetchImpl, wanted);
    pacer.reached(laneOf(src));

    // The same feed as last time: every job on it is saved and up to date. Not after a long break, when jobs may
    // have passed their end date meanwhile.
    const feed = opens ? null : sha1([READ_VERSION, src.countries, src.niche_only, read.jobs]);
    if (feed && feed === src.feed_hash && src.last_synced_at && now.getTime() - Date.parse(src.last_synced_at) < 5 * 24 * HOUR) {
      await topUp();
      await save({ last_synced_at: now.toISOString(), last_error: null });
      return { seen: read.listed.length, imported: src.last_imported ?? 0, added: 0, updated: 0, closed: 0 };
    }
    saved ??= await savedJobs(db, src);
    const live = saved.filter((j) => j.status === "published");
    // An empty board when we had several live jobs is more likely a hiccup than every job closing at once.
    if (!read.listed.length && live.length > 5) throw new Error("The board returned no jobs. Nothing was closed.");

    const picked = new Map<string, Extract<ReturnType<typeof toJob>, { job: unknown }>["job"]>();
    // When each was posted. Outside the fingerprint: boards move this date to look fresh, and that isn't a changed job.
    const posted = new Map<string, string | null>();
    const outside = new Set<string>();
    for (const raw of read.jobs) {
      const t = toJob(raw, src);
      if (raw.ref) refused.delete(raw.ref);
      if ("job" in t) { if (!picked.has(t.job.external_id)) { picked.set(t.job.external_id, t.job); posted.set(t.job.external_id, raw.postedAt); } }
      else if (raw.ref) outside.add(raw.ref);
    }
    // Jobs that aren't for Ocelot are remembered, so their pages aren't opened again at every sync.
    if (opens) for (const ref of [...outside, ...read.blank]) refused.add(ref);
    const listed = new Set(read.listed);
    const liveRefs = new Set(live.map((j) => j.ref));
    const stillRefused = [...refused].filter((r) => listed.has(r) && (outside.has(r) || !liveRefs.has(r)));

    // Jobs that were here before and closed: the same job back on the board opens again under the same address.
    const byId = new Map<string, Omit<Saved, "ref">>(saved.map((j) => [j.external_id ?? "", j]));
    for (const ids of chunks([...picked.keys()].filter((id) => !byId.has(id)), ASK_BATCH)) {
      const { data, error } = await db.from("jobs").select(COLUMNS).eq("source_id", src.id).in("external_id", ids);
      if (error) throw error;
      for (const j of data) byId.set(j.external_id ?? "", j);
    }
    const { data: org, error: noOrg } = await db.from("orgs").select("name").eq("id", src.org_id).single();
    if (noOrg) throw noOrg;

    // Each request to the database is logged, and the logs count toward the plan: write only what changed. A job's
    // fingerprint says whether the board changed it; new jobs go in one batch; the 30 days are topped up in one go.
    let added = 0, updated = 0, closed = 0, reopened = 0, left = 0;
    let fresh: { job: { external_id: string; title: string }; hash: string; slug: string }[] = [];
    const undated: { id: string; day: string }[] = [];
    const wasClosed = (s: string) => s === "closed" || s === "expired";
    const closedHere = new Set(saved.filter((j) => wasClosed(j.status)).map((j) => j.id));
    for (const job of picked.values()) {
      const hash = sha1(job);
      const had = byId.get(job.external_id);
      if (had) {
        const reopen = wasClosed(had.status) && !closedHere.has(had.id);
        const day = posted.get(job.external_id);
        if (day && !had.posted_at && !reopen) undated.push({ id: had.id, day });
        if (had.source_hash === hash && !reopen) continue;
        const { error } = await db.from("jobs").update({ ...job, source_hash: hash, expires_at: until, ...(reopen ? { status: "published", ...(day ? { posted_at: day } : {}) } : {}) }).eq("id", had.id);
        if (error) throw error;
        updated++;
        if (reopen) reopened++;
      } else {
        fresh.push({ job, hash, slug: importedSlug(job.title, org.name, `${src.provider}:${src.board}:${job.external_id}`) });
      }
    }
    // Jobs saved before Ocelot kept posting dates. The first date stays, whatever the board says later.
    for (const some of chunks(undated, WRITE_BATCH)) {
      const { error } = await db.rpc("save_posted_dates", { p_ids: some.map((j) => j.id), p_days: some.map((j) => j.day) });
      if (error) throw error;
    }
    // A board that was deleted and added again takes back its old jobs (same board, same job, same address).
    const back = new Set<string>();
    for (const some of chunks(fresh, ASK_BATCH)) {
      const { data: olds, error } = await db.from("jobs").select("id, slug, closed_by_company").eq("org_id", src.org_id).is("source_id", null).in("slug", some.map((f) => f.slug));
      if (error) throw error;
      for (const old of olds) {
        const f = some.find((x) => x.slug === old.slug)!;
        const { error: e } = await db.from("jobs").update({ ...f.job, source_hash: f.hash, expires_at: until, source_id: src.id, ...(posted.get(f.job.external_id) ? { posted_at: posted.get(f.job.external_id) } : {}), ...(old.closed_by_company ? {} : { status: "published" }) }).eq("id", old.id);
        if (e) throw e;
        back.add(f.slug);
        updated++;
        if (!old.closed_by_company) reopened++;
      }
    }
    fresh = fresh.filter((f) => !back.has(f.slug));
    // Taken before the first write, so boards syncing at the same time don't fill the same space.
    const fits = Math.max(0, Math.min(fresh.length, room.left));
    room.left -= fits;
    left = fresh.length - fits;
    // In batches: each new job runs its own checks (its group, its shown copy, its search row), and one call with a
    // whole big board in it could pass the database's time limit.
    for (const some of chunks(fresh.slice(0, fits), WRITE_BATCH)) {
      const { error } = await db.from("jobs").insert(some.map((f) => ({
        ...f.job, source_hash: f.hash, expires_at: until, org_id: src.org_id, source: "ats", source_id: src.id, apply_method: "external",
        slug: f.slug, status: "published", published_at: now.toISOString(), posted_at: posted.get(f.job.external_id) ?? null,
      })));
      if (error) throw error;
      added += some.length;
    }
    // Closed: jobs that left the board, and jobs that moved to a place Ocelot doesn't cover. The employer still has
    // the second kind open, so those get no closing date.
    const moved = new Set(live.filter((j) => outside.has(j.ref)).map((j) => j.id));
    const offBoard = new Set(goneFrom(live, read, new Set(picked.keys())).map((j) => j.id).filter((id) => !moved.has(id)));
    for (const [set, closed_at] of [[offBoard, now.toISOString()], [moved, null]] as const) for (const ids of chunks([...set], ASK_BATCH)) {
      const { error } = await db.from("jobs").update({ status: "closed", closed_at }).in("id", ids);
      if (error) throw error;
      closed += ids.length;
    }
    const gone = new Set([...offBoard, ...moved]);
    room.left += closed;
    // When part of the list couldn't be read, only the jobs seen on it stay another 30 days.
    if (read.complete) await topUp();
    else await topUp(live.filter((j) => !gone.has(j.id) && listed.has(j.ref) && (j.expires_at ?? "") < soon).map((j) => j.id));

    const imported = live.length - closed + added + reopened;
    // More to open: back in a few hours instead of at the next usual time.
    const more = read.waiting.length > (had ? 0 : MORE_LEFT) && read.jobs.length > 0 && room.left > 0;
    const last = more ? now.getTime() - Math.max(0, src.sync_hours - (had ? 0 : COME_BACK_HOURS)) * HOUR : now.getTime();
    await save({ last_synced_at: new Date(last).toISOString(), last_error: null, last_seen: read.listed.length, last_imported: imported, feed_hash: left ? null : feed, refused: stillRefused });
    return { seen: read.listed.length, imported, added, updated, closed };
  } catch (e) {
    // Database errors arrive as plain objects with a message, not as Error.
    const message = e instanceof Error ? e.message : typeof (e as { message?: unknown })?.message === "string" ? (e as { message: string }).message : String(e);
    // Asked to slow down, or the whole system is down: the board is fine, so it's still due, behind the others that are
    // (081_delayed_boards.sql). One board that can't be reached is tried again at its next usual time.
    const late = e instanceof RateLimited || (e instanceof Unreachable && pacer.unreachable(laneOf(src), src.board));
    await db.from("job_sources").update({ ...(late ? { delayed_at: now.toISOString() } : { last_synced_at: now.toISOString(), feed_hash: null, delayed_at: null }), last_error: message.slice(0, 300) }).eq("id", src.id);
    if (late) throw e instanceof RateLimited ? e : new Down(provider);
    throw new Error(message);
  }
}

// How many more imported jobs fit under the cap.
export async function roomLeft(): Promise<Room> {
  const db = createAdmin();
  const [{ data: settings }, { count, error }] = await Promise.all([
    db.from("app_settings").select("max_imported_jobs").eq("id", true).single(),
    db.from("jobs").select("id", { count: "exact", head: true }).eq("source", "ats").eq("status", "published"),
  ]);
  if (error || !settings) throw new Error(`cap: ${error?.message ?? "no settings"}`);
  return { left: Math.max(0, settings.max_imported_jobs - (count ?? 0)) };
}

// One round: every board due a sync, 24 at a time, the systems taking turns (lanes.ts), for up to 55 minutes. A system
// that asked us to slow down is left alone, and its boards stay due. The next round follows within about a
// minute (rounds.ts). Rounds end so the space under the cap is counted again and big boards get their next turn.
export const BOARD_MINUTES = 55;
export async function runSources(room: Room, budgetMs = BOARD_MINUTES * 60_000): Promise<number> {
  const db = createAdmin();
  let ok = 0;
  await runLanes({
    refill: async (skip) => {
      const { data, error } = await db.rpc("due_sources", { p_limit: PAGE, p_skip: skip });
      if (error) throw error;
      return data ?? [];
    },
    idOf: (s) => s.id, paused: pacer.paused, stopAt: Date.now() + budgetMs, workers: 24,
    work: async (s) => {
      try { await syncSource(s, { room }); ok++; } catch (e) { if (!(e instanceof RateLimited)) console.error(`sync ${s.provider}/${s.board} failed`, e); }
    },
  });
  return ok;
}
