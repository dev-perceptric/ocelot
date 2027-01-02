// Job boards read through more than one call: Workday, BambooHR, Breezy, Rippling, Pinpoint, Teamtailor, Personio,
// Jobvite, JazzHR, iCIMS, Oracle, Paylocity and ADP. Each reader lists the whole board, keeps the jobs whose title Ocelot wants, and opens the
// ones it's asked to (`need`: new jobs, and saved ones due another look) for their text and place. Pages that only show HTML are read from the JobPosting data
// they carry for search engines. Plain functions with no app imports, so tests can run them on saved pages.

import type { RawJob } from "./boards.ts";
import { companyInTexts, siteCompany } from "./names.ts";
import { RateLimited, Unreachable } from "./pace.ts";
import { workdayRef } from "./plan.ts";

export type Get = (url: string, init?: { post?: unknown; text?: boolean }) => Promise<unknown>;
// all: the board takes every role, so readers that search can list everything instead of searching for our roles.
// need: whether to open a listed job. Without it, every job is opened. maxNew: new jobs opened in one go, at most.
// look: only whether the board has jobs for Ocelot matters, so Workday reads one page of its list.
// name: false when the company's name isn't needed, which saves BambooHR a request.
export type Need = "new" | "again" | "no";
export type ReadOpts = { get: Get; wanted: (title: string) => boolean; all?: boolean; need?: (ref: string) => Need; maxNew?: number; name?: boolean; look?: boolean };
// listed: every wanted job on the board, opened or not (see savedRef in plan.ts). complete: the whole list was read.
// waiting: jobs that should have been opened but weren't (too many, or the page didn't load). blank: pages with no job
// data. limited: the system asked for fewer requests before every job was opened.
export type Read = { jobs: RawJob[]; company: string | null; listed: string[]; complete: boolean; waiting: string[]; blank: string[]; limited?: boolean };

export const MORE_PROVIDERS = ["workday", "bamboohr", "breezy", "rippling", "pinpoint", "teamtailor", "personio", "jobvite", "jazzhr", "icims", "oracle", "paylocity", "adp"] as const;
export type MoreProvider = (typeof MORE_PROVIDERS)[number];
// The most jobs listed from one board. Few companies have more, and the rest would crowd out everyone else.
export const MAX_LISTED = 10_000;

type O = Record<string, unknown>;
const s = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() && Number.isFinite(Number(v)) ? Number(v) : null);
const arr = (v: unknown) => (Array.isArray(v) ? (v as O[]) : v && typeof v === "object" ? [v as O] : []);
const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as O) : {});
const period = (v: unknown): "hour" | "month" | "year" | null => {
  const t = String(v ?? "").toLowerCase();
  return /hour/.test(t) ? "hour" : /month/.test(t) ? "month" : /year|annual/.test(t) ? "year" : null;
};
const place = (...parts: unknown[]) => parts.map(s).filter((p) => p && !/^unavailable$/i.test(p)).join(", ");
const titleCase = (slug: string) => slug.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).trim();
const decode = (t: string) => t.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;|&rsquo;/g, "'").replace(/&nbsp;/g, " ");
const strip = (h: string) => decode(h.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
// One line per paragraph, heading or list item.
export const lines = (h: string) => h.replace(/\s+/g, " ").split(/<(?:br|\/?(?:p|div|li|ul|ol|h[1-6]|tr|td|table))\b[^>]*>/i).map(strip).filter(Boolean).join("\n");
const pageTitle = (html: string) => s(strip(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? ""));
const blank = (j: Partial<RawJob> & Pick<RawJob, "externalId" | "title" | "applyUrl">): RawJob => ({
  postingUrl: j.applyUrl, places: [], countries: [], remote: null, hybrid: null, employment: null, experience: null, postedAt: null, html: null, text: null, salary: null, ...j,
});

// Opens the jobs that need it, a few at a time, new ones first. A page that won't load is left for the next sync, and
// so is everything else once the system asks for fewer requests: what was read so far is kept.
export async function openJobs<T>(items: T[], refOf: (item: T) => string, open: (item: T) => Promise<RawJob | null>, { need, maxNew = Infinity }: Pick<ReadOpts, "need" | "maxNew">) {
  const byRef = new Map(items.map((i) => [refOf(i), i]));
  const ask = [...byRef.keys()].map((ref) => ({ ref, need: need?.(ref) ?? "new" }));
  const fresh = ask.filter((a) => a.need === "new").map((a) => a.ref);
  const queue = [...fresh.slice(0, maxNew), ...ask.filter((a) => a.need === "again").map((a) => a.ref)];
  const jobs: RawJob[] = [], waiting = fresh.slice(maxNew), blank: string[] = [];
  let limited = false;
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let ref = queue.shift(); ref !== undefined; ref = queue.shift()) {
      try {
        const j = await open(byRef.get(ref)!);
        if (j) jobs.push({ ...j, ref }); else blank.push(ref);
      } catch (e) {
        waiting.push(ref);
        if (e instanceof RateLimited) { limited = true; waiting.push(...queue.splice(0)); }
      }
    }
  }));
  return { jobs, waiting, blank, limited, listed: [...byRef.keys()] };
}
// Boards whose feed has every job in full.
const whole = (jobs: RawJob[]) => ({ jobs: jobs.map((j) => ({ ...j, ref: j.externalId })), listed: jobs.map((j) => j.externalId), complete: true, waiting: [], blank: [] });

// The day a job was posted, as "2026-12-16" (UTC), from the ways boards write it. Anything that isn't a likely date
// gives null: "Posted Today", dates that read two ways (12/11/2026), empty clocks (1970) and days still to come.
export function postedDay(v: unknown, now = Date.now()): string | null {
  if (typeof v !== "number" && !(typeof v === "string" && /^(\d{4}-\d\d-\d\d|[A-Z][a-z]{2}, \d)/.test(v.trim()))) return null;
  const t = new Date(typeof v === "string" ? v.trim() : v).getTime();
  // A day ahead is fine: it's already tomorrow in Sydney.
  return t >= Date.UTC(2000, 0, 1) && t <= now + 86_400_000 ? new Date(t).toISOString().slice(0, 10) : null;
}

// ---------- JobPosting data on job pages ----------

export function jobFromPage(html: string): (Omit<Partial<RawJob>, "title"> & { company: string | null; title: string | null }) | null {
  for (const [, body] of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    let data: unknown;
    try { data = JSON.parse(body.trim()); } catch { continue; }
    const all = arr(data).flatMap((d) => [d, ...arr(obj(d)["@graph"])]);
    const p = all.find((d) => String(d["@type"] ?? "").includes("JobPosting"));
    if (!p) continue;
    const locs = arr(p.jobLocation).map((l) => obj(l.address));
    const reqs = arr(p.applicantLocationRequirements).map((r) => s(r.name)).filter(Boolean) as string[];
    const pay = obj(p.baseSalary), val = obj(pay.value);
    const min = num(val.minValue) ?? num(val.value), max = num(val.maxValue) ?? num(val.value);
    return {
      title: s(p.title),
      company: s(obj(p.hiringOrganization).name),
      html: s(p.description) ? decode(String(p.description)) : null,
      places: [...locs.map((a) => place(a.addressLocality, a.addressRegion, a.addressCountry)).filter(Boolean), ...reqs],
      countries: locs.map((a) => s(a.addressCountry) ?? s(obj(a.addressCountry).name)).filter(Boolean) as string[],
      remote: /TELECOMMUTE/i.test(String(p.jobLocationType ?? "")) ? true : null,
      employment: [p.employmentType].flat().map(s).filter(Boolean).join(", ") || null,
      salary: min !== null || max !== null ? { min, max, currency: s(pay.currency), period: period(val.unitText) } : null,
      applyUrl: s(p.url) ?? undefined,
      postedAt: postedDay(p.datePosted),
    };
  }
  return null;
}

async function fromPage(get: Get, url: string, id: string, title: string, list: Partial<RawJob> = {}): Promise<RawJob | null> {
  const page = jobFromPage(String(await get(url, { text: true })));
  if (!page) return null;
  return blank({
    externalId: id, title: page.title ?? title, applyUrl: url, ...list,
    html: page.html ?? null, places: page.places?.length ? page.places : list.places ?? [], countries: page.countries ?? [],
    remote: page.remote ?? list.remote ?? null, employment: page.employment ?? list.employment ?? null, salary: page.salary ?? null,
    postedAt: list.postedAt ?? page.postedAt ?? null,
  });
}

// ---------- Readers ----------

// Workday boards are "tenant.wdN.site" (salesforce.wd12.External_Career_Site). Its search finds our kinds of jobs.
export function workdayParts(board: string) {
  const [tenant, wd, ...rest] = board.split(".");
  const site = rest.join(".");
  if (!tenant || !/^wd\d+$/.test(wd ?? "") || !site) return null;
  const host = `${tenant}.${wd}.myworkdayjobs.com`;
  return { tenant, host, site, api: `https://${host}/wday/cxs/${tenant}/${site}`, home: `https://${host}/${site}` };
}

const WORKDAY_MOST = 2000;
// Workday lists 20 jobs a page, newest first. Three things to know: most boards give the total on the first page only,
// a page past the end is page one again, and some boards stop at 2,000 jobs however many there are. Those are read one
// job family (or other filter with the most choices) at a time.
async function workdayList(get: Get, api: string, searchText: string, seen: Map<string, O>, { look = false, facets = {} }: { look?: boolean; facets?: O } = {}): Promise<boolean> {
  let total = 0, read = 0, first: O = {};
  for (let offset = 0; offset === 0 || offset < total; offset += 20) {
    if (seen.size >= MAX_LISTED) return false;
    const page = obj(await get(`${api}/jobs`, { post: { appliedFacets: facets, limit: 20, offset, searchText } }));
    const posts = arr(page.jobPostings);
    if (offset === 0) { first = page; total = Number(page.total ?? 0); }
    read += posts.length;
    for (const p of posts) if (s(p.externalPath)) seen.set(workdayRef(String(p.externalPath)), p);
    if (!posts.length) break;
    if (look) return read >= total;
  }
  // A job added while reading moves the others down a place: one is read twice, none is missed. A job taken off
  // moves them up, so one is missed, and the count comes out short.
  if (total !== WORKDAY_MOST) return read >= total;
  if (Object.keys(facets).length) return false;
  const values = (f: O) => arr(f.values).filter((v) => Number(v.count) > 0 && s(v.id));
  const by = arr(first.facets).filter((f) => s(f.facetParameter) && f.facetParameter !== "distance").sort((a, b) => values(b).length - values(a).length)[0];
  // Every job counts under one choice, or the list isn't whole.
  if (!by || values(by).length < 2) return false;
  let all = true;
  for (const v of values(by)) all = (await workdayList(get, api, searchText, seen, { facets: { [String(by.facetParameter)]: [v.id] } })) && all;
  return all;
}

async function workday(board: string, { get, wanted, all, need, maxNew, look }: ReadOpts): Promise<Read> {
  const w = workdayParts(board);
  if (!w) throw new Error("This Workday board link isn't complete.");
  const seen = new Map<string, O>();
  let complete = true;
  for (const term of all ? [""] : ["sales", "marketing", "customer success"]) complete = (await workdayList(get, w.api, term, seen, { look })) && complete;
  let company: string | null = null;
  const read = await openJobs([...seen.values()].filter((p) => wanted(s(p.title) ?? "")), (p) => workdayRef(String(p.externalPath)), async (p) => {
    const d = obj(await get(`${w.api}${p.externalPath}`));
    const i = obj(d.jobPostingInfo);
    // Workday names the legal entity ("9999 Ochsner Clinic Foundation", "NRF Hong Kong"): keep it only when it
    // names the same company as the board.
    const org = s(obj(d.hiringOrganization).name)?.replace(/^\d+\s+/, "") ?? null;
    const key = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!company && org && (key(org).includes(key(w.tenant)) || key(w.tenant).includes(key(org).slice(0, 6)))) company = org;
    const remote = s(i.remoteType);
    return blank({
      externalId: s(i.id) ?? String(p.externalPath), title: s(i.title) ?? String(p.title),
      applyUrl: s(i.externalUrl) ?? `${w.home}${p.externalPath}`,
      places: [s(i.location), ...arr(i.additionalLocations).map((l) => s(l)), s(p.locationsText)].filter(Boolean) as string[],
      countries: [s(obj(i.country).descriptor)].filter(Boolean) as string[],
      remote: remote ? /remote/i.test(remote) : null, hybrid: remote ? /hybrid/i.test(remote) : null,
      employment: s(i.timeType), html: s(i.jobDescription), postedAt: postedDay(i.startDate),
    });
  }, { need, maxNew });
  return { ...read, complete, company: company ?? titleCase(w.tenant) };
}

// Whose board it is. The careers page itself only says "BambooHR", whoever's it is. null when it doesn't say.
export async function bambooCompany(board: string, get: Get): Promise<string | null> {
  const name = s(obj(obj(await get(`https://${board}.bamboohr.com/careers/company-info`)).result).name);
  return name && !/^bamboohr$/i.test(name) ? name : null;
}

async function bamboohr(board: string, { get, wanted, need, maxNew, name = true }: ReadOpts): Promise<Read> {
  const base = `https://${board}.bamboohr.com/careers`;
  const list = arr(obj(await get(`${base}/list`)).result);
  const read = await openJobs(list.filter((j) => wanted(s(j.jobOpeningName) ?? "")), (j) => String(j.id), async (j) => {
    const o = obj(obj(obj(await get(`${base}/${j.id}/detail`)).result).jobOpening);
    const loc = obj(o.location), ats = obj(o.atsLocation);
    const type = String(o.locationType ?? j.locationType ?? "");
    return blank({
      externalId: String(j.id), title: s(o.jobOpeningName) ?? String(j.jobOpeningName), applyUrl: s(o.jobOpeningShareUrl) ?? `${base}/${j.id}`,
      places: [place(loc.city, loc.state, loc.addressCountry), place(ats.city, ats.state ?? ats.province, ats.country)].filter(Boolean),
      countries: [s(ats.country), s(loc.addressCountry)].filter(Boolean) as string[],
      remote: type === "1" || o.isRemote === true ? true : null, hybrid: type === "2" ? true : null,
      employment: s(o.employmentStatusLabel), html: s(o.description), postedAt: postedDay(o.datePosted),
    });
  }, { need, maxNew });
  let company: string | null = null;
  if (name && read.jobs.length) {
    try { company = await bambooCompany(board, get); } catch { /* name from the board */ }
  }
  return { ...read, complete: true, company: company ?? titleCase(board) };
}

async function breezy(board: string, { get, wanted, need, maxNew }: ReadOpts): Promise<Read> {
  const list = arr(await get(`https://${board}.breezy.hr/json`));
  const read = await openJobs(list.filter((j) => wanted(s(j.name) ?? "") && s(j.url)), (j) => String(j.id), (j) => {
    const loc = obj(j.location);
    return fromPage(get, String(j.url), String(j.id), String(j.name), {
      places: [place(loc.city, s(obj(loc.state).name), s(obj(loc.country).name)), s(loc.name)].filter(Boolean) as string[],
      countries: [s(obj(loc.country).id)].filter(Boolean) as string[], remote: loc.is_remote === true ? true : null, employment: s(obj(j.type).name),
      postedAt: postedDay(j.published_date),
    });
  }, { need, maxNew });
  return { ...read, complete: true, company: s(obj(list[0]?.company).name) ?? titleCase(board) };
}

async function rippling(board: string, { get, wanted, need, maxNew }: ReadOpts): Promise<Read> {
  const api = `https://api.rippling.com/platform/api/ats/v1/board/${encodeURIComponent(board)}/jobs`;
  const list = arr(await get(api));
  let company: string | null = null;
  const read = await openJobs(list.filter((j) => wanted(s(j.name) ?? "")), (j) => String(j.uuid), async (j) => {
    const d = obj(await get(`${api}/${j.uuid}`));
    company ??= s(d.companyName);
    const desc = obj(d.description);
    const places = (Array.isArray(d.workLocations) ? d.workLocations : [obj(j.workLocation).label]).map(s).filter(Boolean) as string[];
    const pay = arr(d.payRangeDetails)[0];
    return blank({
      externalId: String(j.uuid), title: s(d.name) ?? String(j.name), applyUrl: s(d.url) ?? String(j.url), places,
      remote: places.some((p) => /remote/i.test(p)) || null, employment: s(obj(d.employmentType).id),
      html: [s(desc.role), s(desc.company)].filter(Boolean).join("") || (typeof d.description === "string" ? d.description : null),
      salary: pay ? { min: num(pay.rangeStart), max: num(pay.rangeEnd), currency: s(pay.currency), period: period(pay.frequency) } : null,
      postedAt: postedDay(d.createdOn),
    });
  }, { need, maxNew });
  return { ...read, complete: true, company: company ?? titleCase(board) };
}

async function pinpoint(board: string, { get, wanted }: ReadOpts): Promise<Read> {
  const list = arr(obj(await get(`https://${board}.pinpointhq.com/postings.json`)).data);
  const jobs = list.filter((j) => wanted(s(j.title) ?? "") && s(j.url)).map((j) => {
    const loc = obj(j.location);
    const parts = [["", j.description], [j.key_responsibilities_header, j.key_responsibilities], [j.skills_knowledge_expertise_header, j.skills_knowledge_expertise], [j.benefits_header, j.benefits]];
    const visible = j.compensation_visible === true;
    return blank({
      externalId: String(j.id), title: String(j.title), applyUrl: String(j.url),
      places: [place(loc.city, loc.province, loc.country), s(loc.name)].filter(Boolean) as string[],
      remote: j.workplace_type === "remote" ? true : null, hybrid: j.workplace_type === "hybrid" ? true : null, employment: s(j.employment_type_text),
      html: parts.filter(([, b]) => s(b)).map(([h, b]) => `${s(h) ? `<h3>${s(h)}</h3>` : ""}${b}`).join("") || null,
      salary: visible ? { min: num(j.compensation_minimum), max: num(j.compensation_maximum), currency: s(j.compensation_currency), period: period(j.compensation_frequency) } : null,
    });
  });
  return { ...whole(jobs), company: titleCase(board) };
}

const tag = (xml: string, name: string) => {
  const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i"));
  return m ? m[1].replace(/<!\[CDATA\[|\]\]>/g, "").trim() : "";
};
const tags = (xml: string, name: string) => [...xml.matchAll(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "gi"))].map((m) => m[1]);

async function teamtailor(board: string, { get, wanted }: ReadOpts): Promise<Read> {
  const rss = String(await get(`https://${board}.teamtailor.com/jobs.rss`, { text: true }));
  const items = tags(rss, "item");
  const jobs = items.filter((i) => wanted(decode(tag(i, "title")))).map((i) => {
    const locs = tags(i, "tt:location");
    const status = tag(i, "remoteStatus");
    return blank({
      externalId: tag(i, "guid") || tag(i, "link"), title: decode(tag(i, "title")), applyUrl: tag(i, "link"),
      places: locs.map((l) => place(decode(tag(l, "tt:city")), decode(tag(l, "tt:country"))) || decode(tag(l, "tt:name"))).filter(Boolean),
      countries: locs.map((l) => decode(tag(l, "tt:country"))).filter(Boolean),
      remote: /fully|remote/i.test(status) && !/hybrid/i.test(status) ? true : null, hybrid: /hybrid/i.test(status) ? true : null,
      html: decode(tag(i, "description")) || null, postedAt: postedDay(tag(i, "pubDate")),
    });
  });
  return { ...whole(jobs), company: decode(tag(items[0] ?? "", "company_name")) || decode(tag(rss, "title")) || titleCase(board) };
}

async function personio(board: string, { get, wanted }: ReadOpts): Promise<Read> {
  const xml = String(await get(`https://${board}.jobs.personio.de/xml`, { text: true }));
  const jobs = tags(xml, "position").filter((p) => wanted(decode(tag(p, "name")))).map((p) => {
    const id = tag(p, "id");
    const offices = [tag(p, "office"), ...tags(tag(p, "additionalOffices"), "office")].map(decode).filter(Boolean);
    const sal = tag(p, "salaryInformation");
    return blank({
      externalId: id, title: decode(tag(p, "name")), applyUrl: `https://${board}.jobs.personio.de/job/${id}`, places: offices,
      employment: [tag(p, "employmentType"), tag(p, "schedule")].filter(Boolean).join(", ") || null,
      html: tags(p, "jobDescription").map((d) => `<h3>${decode(tag(d, "name"))}</h3>${decode(tag(d, "value"))}`).join("") || null,
      salary: sal ? { min: num(tag(sal, "min")), max: num(tag(sal, "max")), currency: tag(sal, "currencyCode") || null, period: period(tag(sal, "type")) } : null,
      postedAt: postedDay(tag(p, "createdAt")),
    });
  });
  return { ...whole(jobs), company: titleCase(board) };
}

// A category with many jobs shows only the first few, and a "Show More" link to its own pages of 50.
async function jobvite(board: string, { get, wanted, need, maxNew }: ReadOpts): Promise<Read> {
  const rowsIn = (html: string) => [...html.matchAll(/<td class="jv-job-list-name">\s*<a href="([^"]+)">([\s\S]*?)<\/a>[\s\S]*?<td class="jv-job-list-location">([\s\S]*?)<\/td>/gi)]
    .map(([, href, title, where]) => ({ url: new URL(href, "https://jobs.jobvite.com").toString(), title: strip(title), where: strip(where) }));
  const idOf = (r: { url: string }) => new URL(r.url).pathname.split("/").pop()!;
  const html = String(await get(`https://jobs.jobvite.com/${encodeURIComponent(board)}/jobs`, { text: true }));
  const rows = new Map(rowsIn(html).map((r) => [idOf(r), r]));
  let complete = true;
  for (const c of new Set([...html.matchAll(/href="[^"]*\/search\?c=([^"&]+)/gi)].map((m) => m[1]))) {
    for (let p = 0, more = true; more; p++) {
      if (p >= 100) { complete = false; break; }
      const found = rowsIn(String(await get(`https://jobs.jobvite.com/${encodeURIComponent(board)}/search?c=${c}&p=${p}`, { text: true })));
      for (const r of found) rows.set(idOf(r), r);
      more = found.length >= 50;
    }
  }
  const read = await openJobs([...rows.values()].filter((r) => wanted(r.title)), idOf, (r) => fromPage(get, r.url, idOf(r), r.title, { places: [r.where] }), { need, maxNew });
  return { ...read, complete, company: pageTitle(html)?.replace(/\s*(careers?|jobs?)$/i, "") || titleCase(board) };
}

async function jazzhr(board: string, { get, wanted, need, maxNew }: ReadOpts): Promise<Read> {
  const html = String(await get(`https://${board}.applytojob.com/apply`, { text: true }));
  const rows = [...html.matchAll(/<li class="list-group-item">[\s\S]*?<a href="(https:\/\/[^"]+\/apply\/([A-Za-z0-9]+)\/[^"]*)">([\s\S]*?)<\/a>([\s\S]*?)<\/li>/gi)]
    .map(([, url, id, title, rest]) => ({ url, id, title: strip(title), where: strip(rest.replace(/<i[^>]*><\/i>/g, "")) }));
  let company: string | null = null;
  const read = await openJobs(rows.filter((r) => wanted(r.title)), (r) => r.id, async (r) => {
    const page = String(await get(r.url, { text: true }));
    company ??= jobFromPage(page)?.company ?? null;
    const p = jobFromPage(page);
    return p ? blank({ externalId: r.id, title: p.title ?? r.title, applyUrl: r.url, places: p.places?.length ? p.places : [r.where], countries: p.countries ?? [],
      remote: p.remote ?? null, employment: p.employment ?? null, html: p.html ?? null, salary: p.salary ?? null, postedAt: p.postedAt ?? null }) : null;
  }, { need, maxNew });
  return { ...read, complete: true, company: company ?? titleCase(board) };
}

// iCIMS boards are the careers host itself (careers-acme.icims.com).
async function icims(board: string, { get, wanted, need, maxNew }: ReadOpts): Promise<Read> {
  if (!/^[a-z0-9-]+\.icims\.com$/.test(board)) throw new Error("This iCIMS board link isn't complete.");
  const rows = new Map<string, { url: string; id: string; title: string }>();
  let complete = false;
  for (let pr = 0; !complete && pr < 200; pr++) {
    const html = String(await get(`https://${board}/jobs/search?pr=${pr}&in_iframe=1`, { text: true }));
    // Every iCIMS job page is built from parts named like this. Without one it's a notice, such as "down for maintenance".
    if (pr === 0 && !html.includes("iCIMS_")) throw new Unreachable("icims");
    const found = [...html.matchAll(/<a[^>]+href="(https:\/\/[^"]+\/jobs\/(\d+)\/[^"?]+\/job)[^"]*"[^>]*>([\s\S]*?)<\/a>/gi)]
      .map(([, url, id, t]) => ({ url, id, title: strip(t).replace(/^job title\s*/i, "") }));
    // Past the last page there's nothing new.
    complete = found.every((f) => rows.has(f.id));
    for (const f of found) rows.set(f.id, f);
  }
  let company: string | null = null;
  const read = await openJobs([...rows.values()].filter((r) => wanted(r.title)), (r) => r.id, async (r) => {
    const page = String(await get(`${r.url}?in_iframe=1`, { text: true }));
    const p = jobFromPage(page);
    company ??= p?.company ?? null;
    return p ? blank({ externalId: r.id, title: p.title ?? r.title, applyUrl: r.url, places: p.places ?? [], countries: p.countries ?? [],
      remote: p.remote ?? null, employment: p.employment ?? null, html: p.html ?? null, salary: p.salary ?? null, postedAt: p.postedAt ?? null }) : null;
  }, { need, maxNew });
  return { ...read, complete, company: company ?? titleCase(board.split(".")[0].replace(/^(careers|jobs)-/, "")) };
}

// Oracle boards are "server.site" (eeho.fa.us2.CX_1): the start of the address, then the careers site's own number. A
// company can have several sites with jobs in common; the list of boards holds the fewest that cover them.
export function oracleParts(board: string) {
  const m = board.match(/^([a-z0-9-]+\.fa(?:\.[a-z0-9-]+)*)\.([\w-]+)$/i);
  if (!m) return null;
  const host = `${m[1].toLowerCase()}.oraclecloud.com`;
  return { site: m[2], api: `https://${host}/hcmRestApi/resources/latest`, home: `https://${host}/hcmUI/CandidateExperience/en/sites/${m[2]}` };
}
// Oracle lists up to 200 jobs at a time, and none past the first 10,000, so the newest come first.
const ORACLE_PAGE = 200;
async function oracle(board: string, { get, wanted, need, maxNew, name = true }: ReadOpts): Promise<Read> {
  const o = oracleParts(board);
  if (!o) throw new Error("This Oracle board link isn't complete.");
  const rows = new Map<string, O>();
  let total = 0, read = 0, still = true;
  for (let offset = 0; offset === 0 || offset < Math.min(total, MAX_LISTED); offset += ORACLE_PAGE) {
    const page = arr(obj(await get(`${o.api}/recruitingCEJobRequisitions?onlyData=true&expand=requisitionList.secondaryLocations&finder=findReqs;siteNumber=${o.site},limit=${ORACLE_PAGE},offset=${offset},sortBy=POSTING_DATES_DESC`)).items)[0];
    if (!page) throw new Error("Oracle didn't answer with a list for this careers site.");
    const now = num(page.TotalJobsCount) ?? 0;
    if (offset === 0) total = now;
    // A job that left while the list was read moved the others up, so one was missed.
    else if (now !== total) still = false;
    const list = arr(page.requisitionList);
    read += list.length;
    for (const j of list) if (s(j.Id) && s(j.Title)) rows.set(String(j.Id), j);
  }
  // The total counts a few jobs Oracle never lists, on about one board in fourteen. More missing than that isn't whole.
  const complete = still && total <= MAX_LISTED && total - read <= Math.max(5, total * 0.02);
  const company = name && rows.size ? siteCompany(decode(String(await get(o.home, { text: true })).match(/og:site_name"\s+content="([^"]*)"/i)?.[1] ?? "")) : null;
  const opened = await openJobs([...rows.values()].filter((j) => wanted(String(j.Title))), (j) => String(j.Id), async (row) => {
    const j = arr(obj(await get(`${o.api}/recruitingCEJobRequisitionDetails?expand=all&onlyData=true&finder=ById;Id=%22${encodeURIComponent(String(row.Id))}%22,siteNumber=${o.site}`)).items)[0];
    if (!j) return null;
    const more = arr(j.secondaryLocations);
    const where = String(s(j.WorkplaceType) ?? s(row.WorkplaceType) ?? "");
    const part = (title: string, text: unknown) => (s(text) ? `<h3>${title}</h3>${s(text)}` : "");
    return blank({
      externalId: String(row.Id), title: s(j.Title) ?? String(row.Title), applyUrl: `${o.home}/job/${encodeURIComponent(String(row.Id))}`,
      places: [s(j.PrimaryLocation) ?? s(row.PrimaryLocation), ...more.map((l) => s(l.Name))].filter(Boolean) as string[],
      countries: [s(j.PrimaryLocationCountry) ?? s(row.PrimaryLocationCountry), ...more.map((l) => s(l.CountryCode))].filter(Boolean) as string[],
      remote: where ? /remote/i.test(where) : null, hybrid: where ? /hybrid/i.test(where) : null, employment: s(j.JobSchedule),
      html: `${s(j.ExternalDescriptionStr) ?? ""}${part("Responsibilities", j.ExternalResponsibilitiesStr)}${part("Qualifications", j.ExternalQualificationsStr)}${part("About us", j.CorporateDescriptionStr)}` || s(row.ShortDescriptionStr),
      postedAt: postedDay(row.PostedDate) ?? postedDay(j.ExternalPostedStartDate),
    });
  }, { need, maxNew });
  return { ...opened, complete, company };
}

// Paylocity boards are a long id. Their page holds the whole list as data; each job's text is on its own page.
const PAYLOCITY = "https://recruiting.paylocity.com/Recruiting/Jobs";
// Paylocity writes countries with three letters.
const ISO3: Record<string, string> = {
  USA: "US", CAN: "CA", MEX: "MX", GBR: "GB", IRL: "IE", DEU: "DE", FRA: "FR", ESP: "ES", ITA: "IT", NLD: "NL", BEL: "BE", CHE: "CH", AUT: "AT", POL: "PL", PRT: "PT", SWE: "SE", DNK: "DK", NOR: "NO", FIN: "FI",
  JPN: "JP", KOR: "KR", CHN: "CN", HKG: "HK", TWN: "TW", IND: "IN", PHL: "PH", SGP: "SG", MYS: "MY", THA: "TH", VNM: "VN", IDN: "ID", AUS: "AU", NZL: "NZ", BRA: "BR", ARG: "AR", COL: "CO", CHL: "CL", CRI: "CR", ISR: "IL", ARE: "AE", ZAF: "ZA",
};
// Pay written by hand ("$60K - $68K DOE", "$18.50/hr"). Only dollars with a clear hour or year: anything else is left off.
export function payInText(text: string): RawJob["salary"] {
  const found = [...text.matchAll(/\$\s?(\d[\d,]*(?:\.\d+)?)\s?(k\b)?/gi)];
  if (!found.length || found.length > 2) return null;
  // In "$60 - $68K" the K is for both.
  const k = found.some((m) => m[2]);
  const pay = found.map((m) => Number(m[1].replace(/,/g, "")) * (k && Number(m[1].replace(/,/g, "")) < 1000 ? 1000 : 1));
  const hour = /\b(hour|hourly|hr|hrs)\b/i.test(text), year = /\b(year|yearly|yr|annual|annually|annum|salary)\b/i.test(text) || k;
  if (/\b(week|weekly|month|monthly|day|daily|shift|visit|mile)\b/i.test(text) || hour === year) return null;
  const [low, high] = hour ? [5, 500] : [10_000, 2_000_000];
  if (pay.some((p) => !(p >= low && p <= high)) || (pay.length === 2 && pay[0] > pay[1])) return null;
  const upTo = pay.length === 1 && /\bup to\b/i.test(text), from = pay.length === 1 && /\b(from|starting|starts)\b|\+/i.test(text);
  return { min: upTo ? null : pay[0], max: from ? null : pay[pay.length - 1], currency: "USD", period: hour ? "hour" : "year" };
}
async function paylocity(board: string, { get, wanted, need, maxNew }: ReadOpts): Promise<Read> {
  if (!/^[0-9a-f-]{36}$/i.test(board)) throw new Error("This Paylocity board link isn't complete.");
  const html = String(await get(`${PAYLOCITY}/All/${board}`, { text: true }));
  const data = html.match(/window\.pageData\s*=\s*(\{.*\});?[ \t]*\r?$/m)?.[1];
  // A company that left Paylocity has a page with no list.
  if (!data) throw new Error("This Paylocity board isn't open any more.");
  const page = obj(JSON.parse(data));
  if (!Array.isArray(page.Jobs)) throw new Error("Paylocity didn't answer with a list for this board.");
  const rows = arr(page.Jobs).filter((j) => num(j.JobId) !== null && s(j.JobTitle) && j.IsInternal !== true);
  const read = await openJobs(rows.filter((j) => wanted(String(j.JobTitle))), (j) => String(j.JobId), async (j) => {
    const url = `${PAYLOCITY}/Details/${j.JobId}`;
    const text = String(await get(url, { text: true }));
    // The page is a row of headings, each with its text: Job Type, Description, Requirements, Salary Description.
    const body = text.slice(Math.max(0, text.search(/class="job-preview-details"/))).split(/<div class="preview-bottom-apply-btn"/)[0];
    const parts = body.split(/<div class="job-listing-header">/).slice(1).map((p) => {
      const end = p.indexOf("</div>");
      return [strip(p.slice(0, end)), p.slice(end + 6)] as const;
    });
    const part = (name: string) => parts.find(([t]) => t.toLowerCase() === name)?.[1] ?? "";
    if (!strip(part("description") + part("requirements"))) return null;
    const l = obj(j.JobLocation), country = s(l.Country)?.toUpperCase() ?? "", site = s(j.LocationName) ?? s(l.Name);
    const where = place(l.City, l.State);
    // Type 1 is "Hybrid Remote" on the job's page, and 2 "Fully Remote" when the job is remote at all.
    const away = j.IsRemote === true, hybrid = away && num(j.IndeedRemoteType) === 1;
    return blank({
      externalId: String(j.JobId), title: String(j.JobTitle).trim(), applyUrl: url,
      // An office's own name ("Warsaw Plant 2") only counts when there's no town.
      places: [where || site].filter(Boolean) as string[], countries: [ISO3[country] ?? country].filter(Boolean),
      remote: away ? !hybrid : null, hybrid: hybrid || null,
      employment: strip(part("job type")) || null, salary: payInText(strip(part("salary description"))),
      html: `${part("description")}${strip(part("requirements")) ? `<h3>Requirements</h3>${part("requirements")}` : ""}`,
      postedAt: postedDay(j.PublishedDate),
    });
  }, { need, maxNew });
  return { ...read, complete: true, company: paylocityCompany(s(page.ModuleTitle)) };
}
// "107999 - OnQGlobal Inc" -> "OnQGlobal Inc", "Lakeside University Default" -> "Lakeside University"; null when the
// title only says what the page is ("Join Our Team").
const PAGE_END = /[\s,|(–-]+(?:default(?: page)?|all (?:jobs|locations|roles|brands|markets|postings)(?: page)?|(?:(?:current|open|available|job|career|faculty) )+(?:openings?|positions?|opport\w*)|(?:entry level |summer )?internships?|join (?:us|our team)|corporate(?: office| roles)?|seasonal(?: employment| positions)?|hourly|spanish|english|internal|external(?: candidates)?|(?:non )?main page)\)?$/i;
const PAGE_START = /^(?:(?:internships?|positions?|student employment|join us|careers?|jobs?) (?:at|with)|join(?: the)?(?= .* (?:team|crew)$)|seasonal(?= \S+ \S))\s+/i;
const PAGE_ONLY = /^(?:all|any|our|us|we|the|a|of|at|to|and|or|with|join|become|part|full|time|year|round|team|current|currently|actively|open|available|new|positions?|postings?|openings?|opening|opportunit(?:y|ies)|jobs?|job's|careers?|roles?|internships?|volunteers?|seasonal|hourly|default|page|website|main|office|corporate|company|warehouse|retail|internal|external|employment|hiring|now|apply|here|do|not|use|english|spanish|test|\d+)$/i;
export function paylocityCompany(title: string | null): string | null {
  let name = decode(title ?? "").replace(/^\d{4,}\s*[-–]\s*/, "").trim();
  const joined = /^join\b/i.test(name);
  for (let was = ""; was !== name; ) { was = name; name = name.replace(PAGE_END, "").replace(PAGE_START, "").trim(); }
  if (joined) name = name.replace(/\s+(?:team|crew)$/i, "");
  return name.split(/[^\p{L}\p{N}']+/u).filter(Boolean).every((w) => PAGE_ONLY.test(w)) ? null : siteCompany(name);
}

// ADP Workforce Now boards are "client.careercenter": a long id, then which of the company's career centers.
const ADP_FIRST = "19000101_000001"; // the one every company starts with, which links often leave out
export function adpParts(board: string) {
  const m = board.match(/^([0-9a-f-]{36})\.(\d+_\d+)$/i);
  if (!m) return null;
  const q = `cid=${m[1].toLowerCase()}&ccId=${m[2]}&lang=en_US`;
  return {
    api: "https://workforcenow.adp.com/mascsr/default/careercenter/public/events/staffing/v1/job-requisitions", q: `${q}&locale=en_US`,
    home: `https://workforcenow.adp.com/mascsr/default/mdf/recruitment/recruitment.html?${q}`,
  };
}
// ADP gives 20 jobs at a time, whatever is asked for.
const ADP_PAGE = 20;
async function adp(board: string, { get, wanted, need, maxNew, look }: ReadOpts): Promise<Read> {
  const a = adpParts(board);
  if (!a) throw new Error("This ADP board link isn't complete.");
  const field = (j: O, group: string, code: string) => arr(obj(j.customFieldGroup)[group]).find((f) => obj(f.nameCode).codeValue === code) ?? {};
  const rows = new Map<string, O>();
  let total = 0, still = true;
  // Skipping 20 starts at job 20, not 21, so the page at the very end counts too. The Map drops what comes twice.
  for (let skip = 0; skip <= Math.min(total, MAX_LISTED); skip += ADP_PAGE) {
    const page = obj(await get(`${a.api}?${a.q}&$top=${ADP_PAGE}&$skip=${skip}`));
    const now = num(obj(page.meta).totalNumber);
    if (now === null || !Array.isArray(page.jobRequisitions)) throw new Error("ADP didn't answer with a list for this board.");
    if (skip === 0) total = now;
    // A job that left while the list was read moved the others up, so one was missed.
    else if (now !== total) still = false;
    const list = arr(page.jobRequisitions);
    for (const j of list) if (s(j.itemID)) rows.set(String(j.itemID), j);
    if (!list.length || look) break;
  }
  const complete = still && rows.size >= total;
  const open = [...rows.values()].filter((j) => s(j.requisitionTitle) && field(j, "indicatorFields", "InternalPostingFlag").indicatorValue !== true);
  const read = await openJobs(open.filter((j) => wanted(String(j.requisitionTitle))), (j) => String(j.itemID), async (row) => {
    const j = obj(await get(`${a.api}/${encodeURIComponent(String(row.itemID))}?${a.q}`));
    const text = s(j.requisitionDescription), id = s(field(row, "stringFields", "ExternalJobID").stringValue);
    if (!text || !id) return null;
    // "Hamilton, ON, CA": the last part is the country. With two parts it's a state ("Portland, OR").
    const named = arr(j.requisitionLocations ?? row.requisitionLocations).map((l) => {
      const name = s(obj(l.nameCode).shortName) ?? "", parts = name.split(",").map((p) => p.trim()).filter(Boolean);
      const country = parts.length > 2 && /^[A-Z]{2}$/.test(parts[parts.length - 1]) ? parts.pop()! : null;
      const at = obj(l.address);
      return { country, where: parts.join(", ") || place(at.cityName, obj(at.countrySubdivisionLevel1).codeValue) };
    });
    const pay = obj(j.payGradeRange), rate = (k: string) => num(obj(pay[k]).amountValue) || null; // 0 when only "up to" is given
    const min = rate("minimumRate"), max = rate("maximumRate"), top = max ?? min ?? 0;
    // Many companies leave "Annually" on an hourly rate. Nobody earns $19 a year, so up to 50 it's an hour's pay, and
    // from there to 10,000 it isn't clear what was meant.
    const said = period(field(j, "codeFields", "SalaryType").shortName), per = said === "year" && top <= 50 ? "hour" : said;
    const type = s(obj(j.workLevelCode).shortName);
    return blank({
      externalId: String(row.itemID), title: String(row.requisitionTitle).trim(), applyUrl: `${a.home}&jobId=${encodeURIComponent(id)}`,
      places: named.map((n) => n.where).filter(Boolean), countries: named.map((n) => n.country).filter(Boolean) as string[],
      // Companies write their own: "FT-SAL-EXREG", "Full Time Regular".
      employment: type?.replace(/\bft\b/i, "Full Time").replace(/\bpt\b/i, "Part Time") ?? null,
      salary: top && !(per === "year" && top < 10_000) ? { min, max, currency: s(obj(pay.minimumRate).currencyCode) ?? s(obj(pay.maximumRate).currencyCode), period: per } : null,
      html: text, postedAt: postedDay((s(j.postDate) ?? s(row.postDate))?.slice(0, 10)), // the clock has no time zone
    });
  }, { need, maxNew });
  // ADP never says whose board it is, so the name comes from what the jobs say about their employer. Often null: then
  // the board isn't added by itself (discover.ts).
  return { ...read, complete, company: companyInTexts(read.jobs.map((j) => lines(j.html ?? ""))) };
}

export const READERS: Record<MoreProvider, (board: string, o: ReadOpts) => Promise<Read>> = {
  workday, bamboohr, breezy, rippling, pinpoint, teamtailor, personio, jobvite, jazzhr, icims, oracle, paylocity, adp,
};

// Where people see each board, for Admin and for finding the company's logo.
export function boardHome(p: MoreProvider, board: string): string | null {
  switch (p) {
    case "workday": return workdayParts(board)?.home ?? null;
    case "bamboohr": return `https://${board}.bamboohr.com/careers`;
    case "breezy": return `https://${board}.breezy.hr/`;
    case "rippling": return `https://ats.rippling.com/${board}/jobs`;
    case "pinpoint": return `https://${board}.pinpointhq.com/`;
    case "teamtailor": return `https://${board}.teamtailor.com/jobs`;
    case "personio": return `https://${board}.jobs.personio.de/`;
    case "jobvite": return `https://jobs.jobvite.com/${board}/jobs`;
    case "jazzhr": return `https://${board}.applytojob.com/apply`;
    case "icims": return `https://${board}/jobs`;
    case "oracle": return oracleParts(board)?.home ?? null;
    case "paylocity": return `${PAYLOCITY}/All/${board}`;
    case "adp": return adpParts(board)?.home ?? null;
  }
}

// A link to one of these boards -> its provider and board name.
export function parseMoreLink(u: URL): { provider: MoreProvider; board: string } | null {
  const host = u.hostname.toLowerCase();
  const parts = u.pathname.split("/").filter(Boolean);
  const sub = host.split(".")[0];
  let m: RegExpMatchArray | null;
  if ((m = host.match(/^([a-z0-9-]+)\.(wd\d+)\.myworkdayjobs\.com$/))) {
    const site = /^[a-z]{2}-[a-z]{2}$/i.test(parts[0] ?? "") ? parts[1] : parts[0];
    return site ? { provider: "workday", board: `${m[1]}.${m[2]}.${site}` } : null;
  }
  if (host.endsWith(".bamboohr.com")) return { provider: "bamboohr", board: sub };
  if (host.endsWith(".breezy.hr")) return { provider: "breezy", board: sub };
  if (host === "ats.rippling.com" && parts[0]) return { provider: "rippling", board: parts[0] };
  if (host.endsWith(".pinpointhq.com")) return { provider: "pinpoint", board: sub };
  if (host.endsWith(".teamtailor.com")) return { provider: "teamtailor", board: sub };
  if (/\.jobs\.personio\.(de|com)$/.test(host)) return { provider: "personio", board: sub };
  if (host === "jobs.jobvite.com" && parts[0]) return { provider: "jobvite", board: parts[0] };
  if (host.endsWith(".applytojob.com")) return { provider: "jazzhr", board: sub };
  if (/^[a-z0-9-]+\.icims\.com$/.test(host) && !["www", "cdn01", "cdn02", "images"].includes(sub)) return { provider: "icims", board: host };
  if ((m = `${host}${u.pathname}`.match(/^([a-z0-9-]+\.fa(?:\.[a-z0-9-]+)*)\.oraclecloud\.com\/hcmui\/candidateexperience\/[a-z-]+\/sites\/([\w-]+)/i))) return { provider: "oracle", board: `${m[1]}.${m[2]}` };
  if (host === "recruiting.paylocity.com" && (m = u.pathname.match(/\/jobs\/all\/([0-9a-f-]{36})(?:\/|$)/i))) return { provider: "paylocity", board: m[1].toLowerCase() };
  if (host === "workforcenow.adp.com") {
    const cid = u.searchParams.get("cid") ?? "", center = u.searchParams.get("ccId") || ADP_FIRST;
    return /^[0-9a-f-]{36}$/i.test(cid) && /^\d+_\d+$/.test(center) ? { provider: "adp", board: `${cid.toLowerCase()}.${center}` } : null;
  }
  return null;
}
