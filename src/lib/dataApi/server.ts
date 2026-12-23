import "server-only";
import { createHash } from "node:crypto";
import { after } from "next/server";
import { createAdmin } from "@/lib/supabase/server";
import { CITIES, COUNTRIES } from "@/lib/places";
import { REGIONS } from "@/lib/regions";
import { CATEGORIES, INDUSTRIES, ROLES } from "@/lib/taxonomy";
import { Gate, Rate } from "./limits";
import { COMPANY_CREDITS } from "@/lib/dataPacks";
import { SIGNAL_TERMS, TOOL_TERMS, TOPIC_TERMS, type Term } from "@/lib/terms";
import { toCompany, type Facts, type FactTerm } from "./company";
import { tellLow } from "./low";
import { isId, LEVEL_WORDS, readCompanySearch, readIds, readSearch, readSites, TYPE_WORDS, WORKPLACE_WORDS, writeNext, type Read } from "./request";
import { JOB_COLUMNS, seconds, toJob, type JobRow } from "./shape";

// The jobs API at api.joinocelot.com (docs/m16-jobs-api.md). It runs in its own container (API_ONLY=1); the key is
// checked in answer(), before any call below runs, and only then is the server's own database access used.

const DAILY = 500;
// Unlimited accounts are Ocelot's own products (078_unlimited_accounts.sql). They still take turns in the gate below.
const PER_SECOND = { free: 2, paid: 5, unlimited: 50 };
const MAX_BODY = 100_000;
const rate = new Rate();
// The database serves the website too, so only 3 searches run at the same moment.
const gate = new Gate({ each: 4, all: 3, waiting: 12 });
// Remembered to hold back fast callers before asking the database. Never used to let someone in.
const known = new Map<string, { account: string; perSecond: number }>();

class Refusal extends Error {
  status: number; code: string; headers: Record<string, string>;
  constructor(status: number, code: string, message: string, headers: Record<string, string> = {}) { super(message); this.status = status; this.code = code; this.headers = headers; }
}
// What went wrong, with a link to the part of the docs that explains it.
const mistake = (status: number, code: string, message: string, headers?: Record<string, string>) => reply(status, { error: { code, message, docs: `https://joinocelot.com/docs/api/errors#${code}` } }, headers);
type Caller = { account: string; texts: boolean };
type Db = ReturnType<typeof createAdmin>;
type Call = (db: Db, who: Caller, req: Request, id: string) => Promise<unknown>;

const reply = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex", ...headers } });
const n = (x: number) => x.toLocaleString("en-US");
type Result = { data: unknown; error: { code?: string; message: string } | null };
// What the database answered, or an error the customer can act on.
const must = <R extends Result>({ data, error }: R): Extract<R, { error: null }>["data"] => {
  if (error?.code === "57014") throw new Refusal(503, "too_slow", "That search took too long. Add a filter, such as a country or a date, and try again. Nothing was charged.");
  if (error) throw new Error(`${error.code ?? ""} ${error.message}`);
  return data as Extract<R, { error: null }>["data"];
};
const valid = <T>(r: Read<T>): T => { if (!r.ok) throw new Refusal(400, "bad_request", r.message); return r.value; };

async function readBody(req: Request): Promise<unknown> {
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const part of (req.body ?? []) as unknown as AsyncIterable<Uint8Array>) {
    if ((size += part.length) > MAX_BODY) throw new Refusal(413, "too_big", "That request is too big. Send up to 1,000 ids at a time.");
    parts.push(part);
  }
  const text = Buffer.concat(parts).toString("utf8").trim();
  if (!text) return {};
  try { return JSON.parse(text); } catch { throw new Refusal(400, "bad_request", "The request isn't valid JSON. Check for a missing quote or comma."); }
}
async function heavy<T>(who: Caller, work: () => Promise<T>): Promise<T> {
  try { return await gate.run(who.account, work); } catch (e) {
    if (e instanceof Error && e.message === "too_many") throw new Refusal(429, "too_many_at_once", "You can run 4 searches at the same time. Wait for one to finish.", { "Retry-After": "1" });
    if (e instanceof Error && e.message === "busy") throw new Refusal(503, "busy", "Ocelot is busy right now. Try again in a few seconds. Nothing was charged.", { "Retry-After": "5" });
    throw e;
  }
}

// fits: how many jobs or companies the credits left would pay for.
async function tooFew(db: Db, what: string, left: number, fits: number) {
  const { data: settings } = await db.from("app_settings").select("data_sales").maybeSingle();
  const have = left ? `${n(left)} ${left === 1 ? "credit" : "credits"}` : "no credits left";
  return new Refusal(402, "not_enough_credits", `This page has ${what} you have ${have}. ${fits ? `Ask for ${n(fits)} or fewer.` : "250 free ones arrive on the 1st of each month."}${
    settings?.data_sales ? " You can add credits at https://joinocelot.com/data/account/credits." : ""}`);
}
// Reads the jobs first and pays for them last, so a hiccup in between never costs anyone a credit.
async function sell(db: Db, who: Caller, ids: string[]) {
  const rows = ids.length ? must(await db.from("jobs").select(JOB_COLUMNS).in("id", ids)) as unknown as JobRow[] : [];
  const byId = new Map(rows.map((r) => [r.id, r]));
  const paid = must(await db.rpc("api_take", { p_account: who.account, p_jobs: ids.filter((id) => byId.has(id)) }).single());
  if (paid.reason === "suspended") throw suspended();
  // Written after the answer has gone, so the customer never waits for it.
  if (paid.low) after(() => tellLow(who.account, paid.left_now));
  if (!paid.ok) throw await tooFew(db, `${n(paid.fresh)} new ${paid.fresh === 1 ? "job" : "jobs"} and`, paid.left_now, paid.left_now);
  const sent = new Set(paid.jobs);
  return { jobs: ids.flatMap((id) => (sent.has(id) ? [toJob(byId.get(id)!, who.texts)] : [])), credits: { used: paid.charged, left: paid.left_now } };
}
const suspended = () => new Refusal(403, "suspended", "This account is suspended. Write to hello@joinocelot.com and we'll sort it out together.");

const search: Call = async (db, who, req) => {
  const { filters, limit, after } = valid(readSearch(await readBody(req)));
  return heavy(who, async () => {
    // One more than asked for tells whether there's another page.
    const found = must(await db.rpc("api_search", { ...filters, p_limit: limit + 1, ...(after ? { p_at: after.at, p_id: after.id } : {}) }));
    const page = found.slice(0, limit), last = page.at(-1);
    const { jobs, credits } = await sell(db, who, page.map((j) => j.id));
    return { jobs, next: found.length > limit && last ? writeNext(last.first_seen, last.id) : null, credits };
  });
};

const count: Call = async (db, who, req) => {
  const { filters } = valid(readSearch(await readBody(req)));
  return heavy(who, async () => ({ count: Number(must(await db.rpc("api_count", filters))) }));
};

const oneJob: Call = async (db, who, _req, id) => {
  if (!isId(id)) throw new Refusal(400, "bad_request", "That isn't a job id. Search gives each job's id.");
  const { jobs, credits } = await sell(db, who, [id.toLowerCase()]);
  if (!jobs.length) throw new Refusal(404, "not_found", "Ocelot doesn't have that job, or can't share it.");
  return { job: jobs[0], credits };
};

const status: Call = async (db, who, req) => {
  const ids = valid(readIds(await readBody(req)));
  const rows = must(await db.rpc("api_status", { p_account: who.account, p_jobs: ids }));
  const had = new Set(rows.map((r) => r.id));
  return { jobs: rows.map((r) => ({ id: r.id, status: r.status, closed_at: seconds(r.closed_at) })), unknown: ids.filter((id) => !had.has(id)) };
};

// Companies, the same way: read first, pay last. asked: the tools, topics and signals to show the sentence for.
const QUOTES = 5;
async function sellCompanies(db: Db, who: Caller, ids: string[], asked: (t: FactTerm) => boolean, most = QUOTES) {
  const rows = ids.length ? must(await db.rpc("api_company_facts", { p_orgs: ids })) as unknown as Facts[] : [];
  const byId = new Map(rows.map((r) => [r.id, r]));
  const quoted = who.texts ? [...new Set(rows.flatMap((r) => r.terms.filter((t) => t.job && asked(t)).slice(0, most).map((t) => t.job!.id)))] : [];
  const texts = new Map<string, string>();
  for (let i = 0; i < quoted.length; i += 100) for (const j of must(await db.from("jobs").select("id, description").in("id", quoted.slice(i, i + 100)))) texts.set(j.id, j.description);
  const paid = must(await db.rpc("api_take_companies", { p_account: who.account, p_orgs: ids.filter((id) => byId.has(id)) }).single());
  if (paid.reason === "suspended") throw suspended();
  if (paid.low) after(() => tellLow(who.account, paid.left_now));
  if (!paid.ok) throw await tooFew(db, `${n(paid.fresh)} new ${paid.fresh === 1 ? "company" : "companies"} at ${COMPANY_CREDITS} credits each, and`, paid.left_now, Math.floor(paid.left_now / COMPANY_CREDITS));
  const sent = new Set(paid.companies);
  return { companies: ids.flatMap((id) => (sent.has(id) ? [toCompany(byId.get(id)!, texts, asked)] : [])), credits: { used: paid.charged, left: paid.left_now } };
}

const companySearch: Call = async (db, who, req) => {
  const { filters: f, limit, after } = valid(readCompanySearch(await readBody(req)));
  const wanted = new Set([...[...(f.p_tools ?? []), ...(f.p_all_tools ?? [])].map((t) => `tool ${t}`), ...(f.p_topics ?? []).map((t) => `topic ${t}`), ...(f.p_signals ?? []).map((t) => `signal ${t}`)]);
  return heavy(who, async () => {
    const found = must(await db.rpc("api_company_search", { ...f, p_limit: limit + 1, ...(after ? { p_at: after.at, p_id: after.id } : {}) }));
    const page = found.slice(0, limit), last = page.at(-1);
    const jobs = must(await db.from("jobs").select("id, title, url:source_url, posted_at").eq("source", "ats").in("id", page.map((c) => c.newest_job)));
    const { companies, credits } = await sellCompanies(db, who, page.map((c) => c.id), (t) => wanted.has(`${t.kind} ${t.term}`));
    const matching = new Map(page.map((c) => [c.id, { matching_jobs: c.matching_jobs, matching_job: jobs.find((j) => j.id === c.newest_job) ?? null }]));
    return { companies: companies.map((c) => ({ ...c, ...matching.get(c.id)! })), next: found.length > limit && last ? writeNext(last.newest, last.id) : null, credits };
  });
};

// Companies by the address of their website. Without sentences, so a hundred companies stay quick to read.
const companiesBySite: Call = async (db, who, req) => {
  const sites = valid(readSites(await readBody(req)));
  return heavy(who, async () => {
    const found = must(await db.rpc("api_companies_by_site", { p_sites: sites }));
    const { companies, credits } = await sellCompanies(db, who, found.map((f) => f.id), () => false);
    const siteOf = new Map(found.map((f) => [f.id, f.site])), got = companies.map((c) => ({ ...c, matched_website: siteOf.get(c.id)! })), had = new Set(got.map((c) => c.matched_website));
    return { companies: got, unknown: sites.filter((s) => !had.has(s)), credits };
  });
};

const companyCount: Call = async (db, who, req) => {
  const { filters } = valid(readCompanySearch(await readBody(req)));
  return heavy(who, async () => ({ count: Number(must(await db.rpc("api_company_count", filters))) }));
};

const oneCompany: Call = async (db, who, _req, id) => {
  if (!isId(id)) throw new Refusal(400, "bad_request", "That isn't a company id. GET /v1/companies?q=name finds it.");
  return heavy(who, async () => {
    const { companies, credits } = await sellCompanies(db, who, [id.toLowerCase()], () => true, Infinity);
    if (!companies.length) throw new Refusal(404, "not_found", "Ocelot doesn't have that company, or can't share it.");
    return { company: companies[0], credits };
  });
};

const companies: Call = async (db, who, req) => {
  const q = (new URL(req.url).searchParams.get("q") ?? "").replaceAll("\u0000", "").trim();
  if (q.length < 2 || q.length > 100) throw new Refusal(400, "bad_request", "Add q with 2 to 100 letters of the company's name, like /v1/companies?q=acme.");
  return heavy(who, async () => ({ companies: must(await db.rpc("api_companies", { p_name: q })) }));
};

const named = (list: readonly { slug: string; name: string }[]) => list.map(({ slug, name }) => ({ id: slug, name }));
const grouped = (list: Term[]) => list.map(({ id, name, group }) => ({ id, name, group }));
const LISTS = {
  countries: COUNTRIES.map((c) => ({ id: c.country_code, name: c.name })),
  cities: CITIES.map((c) => ({ id: c.slug, name: c.name, country: c.country_code })),
  regions: REGIONS.map((r) => ({ id: r.code, name: r.name })),
  areas: named(CATEGORIES), roles: ROLES.map((r) => ({ id: r.slug, name: r.name, area: r.category })), industries: named(INDUSTRIES),
  workplaces: WORKPLACE_WORDS, levels: LEVEL_WORDS, types: TYPE_WORDS,
  tools: grouped(TOOL_TERMS), topics: grouped(TOPIC_TERMS), signals: SIGNAL_TERMS.map(({ id, name, line }) => ({ id, name, means: line })),
};
const lists: Call = async () => LISTS;

const credits: Call = async (db, who) => {
  // The balance first: asking for it adds this month's free credits.
  const balance = must(await db.rpc("api_balance", { p_account: who.account }).single());
  const [lots, days] = await Promise.all([
    db.from("data_credits").select("kind, amount, used, expires_at").eq("account_id", who.account).gt("expires_at", new Date().toISOString()).order("expires_at"),
    db.from("data_usage").select("day, calls, jobs, companies, credits").eq("account_id", who.account).order("day", { ascending: false }).limit(31),
  ]);
  return {
    left: balance.left_now,
    ending: must(lots).filter((l) => l.used < l.amount).map((l) => ({ kind: l.kind, left: l.amount - l.used, ends_at: seconds(l.expires_at) })),
    days: must(days),
  };
};

// The address after /v1/, then the method. "jobs/*" is one job by its id, and "companies/*" one company.
const CALLS: Record<string, Partial<Record<string, Call>>> = {
  "jobs/search": { POST: search }, "jobs/count": { POST: count }, "jobs/status": { POST: status }, "jobs/*": { GET: oneJob },
  companies: { GET: companies }, "companies/search": { POST: companySearch }, "companies/count": { POST: companyCount }, "companies/by-website": { POST: companiesBySite }, "companies/*": { GET: oneCompany }, lists: { GET: lists }, credits: { GET: credits },
};

export async function answer(req: Request, path: string[]): Promise<Response> {
  // Every other copy of the app (the website, the hourly run) leaves these addresses alone.
  if (process.env.API_ONLY !== "1") return mistake(404, "wrong_address", "Ocelot's API is at https://api.joinocelot.com/v1.");
  const limits: Record<string, string> = {};
  try {
    const call = CALLS[path.join("/")] ?? (path.length === 2 && ["jobs", "companies"].includes(path[0]) ? CALLS[`${path[0]}/*`] : undefined);
    if (!call) throw new Refusal(404, "not_found", `There's no call at /v1/${path.join("/").slice(0, 80)}. The calls are jobs/search, jobs/count, jobs/{id}, jobs/status, companies, companies/search, companies/count, companies/by-website, companies/{id}, lists and credits.`);
    const run = call[req.method];
    if (!run) throw new Refusal(405, "wrong_method", `Use ${Object.keys(call)[0]} for this call.`, { Allow: Object.keys(call).join(", ") });

    const key = /^Bearer\s+(ocelot_live_[0-9a-f]{64})$/i.exec(req.headers.get("authorization")?.trim() ?? "")?.[1];
    if (!key) {
      throw new Refusal(401, "no_key", req.headers.has("authorization") ? "That doesn't look like an Ocelot key. The header should be: Authorization: Bearer ocelot_live_..."
        : "Add your key in a header: Authorization: Bearer ocelot_live_... You can make one at https://joinocelot.com/data/account.");
    }
    const hash = createHash("sha256").update(key.toLowerCase()).digest("hex");
    const hold = (name: string, perSecond: number) => {
      const r = rate.take(name, perSecond);
      limits["X-RateLimit-Limit"] = String(perSecond);
      limits["X-RateLimit-Remaining"] = String(r.left);
      if (!r.ok) throw new Refusal(429, "too_fast", `You can make ${perSecond} calls a second. Wait a second and try again.`, { "Retry-After": "1" });
    };
    const seen = known.get(hash);
    // Traefik puts the caller's address last.
    if (seen) hold(seen.account, seen.perSecond);
    else hold(`from ${req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "nowhere"}`, 5);

    const db = createAdmin();
    const who = must(await db.rpc("api_call", { p_hash: hash }).maybeSingle());
    if (!who) { known.delete(hash); throw new Refusal(401, "unknown_key", "This key doesn't work. It may have been switched off. You can make a new one at https://joinocelot.com/data/account."); }
    if (who.suspended) throw suspended();
    if (known.size > 10_000) known.clear();
    const perSecond = PER_SECOND[who.unlimited ? "unlimited" : who.paid ? "paid" : "free"];
    known.set(hash, { account: who.account_id, perSecond });
    if (!seen) hold(who.account_id, perSecond);
    if (!who.paid) {
      limits["X-Daily-Limit"] = String(DAILY);
      limits["X-Daily-Remaining"] = String(Math.max(0, DAILY - who.calls));
      if (!who.allowed) throw new Refusal(429, "daily_limit", `Free accounts can make ${DAILY} calls a day. The count starts again at midnight UTC.`, { "Retry-After": String(86_400 - Math.floor(Date.now() / 1000) % 86_400) });
    }
    return reply(200, await run(db, { account: who.account_id, texts: who.texts }, req, path[1] ?? ""), limits);
  } catch (e) {
    if (e instanceof Refusal) return mistake(e.status, e.code, e.message, { ...limits, ...e.headers });
    console.error("jobs api", path[0], e);
    return mistake(503, "try_again", "Something went wrong on our side. Try again in a moment. You never pay twice for the same job or company.", { ...limits, "Retry-After": "5" });
  }
}
