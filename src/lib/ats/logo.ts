import "server-only";
import { createHash } from "node:crypto";
import { lookup } from "node:dns/promises";
import { slugify } from "@/lib/jobs";
import { createAdmin } from "@/lib/supabase/server";
import { isClassic, linksToBoard, type Provider } from "./boards";
import { boardHome } from "./readers";
import {
  forSale, guessLabels, iconsFromHome, imageKind, isAtsHost, LOGO_TYPES, logosFromBoardPage, looksLikeCompany, nobodysSite, pngFromIco,
  privateAddress, safeUrl, siteFits, siteFromLinks, siteFromText, siteHost, siteInName, websiteFromBoardPage,
} from "./site";

// Logos for imported companies, tried in this order until one is found:
// 1. The company's website, known from where its jobs link to, where its board sends people, the site its board
//    links to, the site its job posts name, or a website in its name. The logo is the site's icon (phone icon, drawn icon, largest icon,
//    then the icon search engines keep for it).
// 2. The logo the company uploaded to its job board. Its website is still looked for as in 3, because customers of the
//    API match companies by their website.
// 3. A guess at its website (<name>.com, .io and others) whose page title names the company, and that links to the
//    company's job board or talks about the same things as its job posts (siteFits). Then that site's icon.
// 4. <name>.com when that site turns robots away: the icon search engines keep for it.
// A wrong logo is worse than none (the company's initials show instead), so an address that's parked, for sale or on a
// website host is skipped, and so are the pictures website builders give every new site.
// Saved in our own storage. A company that set its own logo is never touched.

const TEST_BASE = process.env.ATS_TEST_URL;
const MAX_PAGE = 2_000_000;
const MAX_IMAGE = 1_048_576;
const MIN_SIDE = 32;
const GOOD_SIDE = 96;

const BOARD_PAGES: Partial<Record<Provider, (b: string) => string[]>> = {
  greenhouse: (b) => [`https://job-boards.greenhouse.io/${b}`, `https://job-boards.eu.greenhouse.io/${b}`],
  lever: (b) => [`https://jobs.lever.co/${b}`, `https://jobs.eu.lever.co/${b}`],
  ashby: (b) => [`https://jobs.ashbyhq.com/${b}`],
  smartrecruiters: (b) => [`https://careers.smartrecruiters.com/${b}`],
  recruitee: (b) => [`https://${b}.recruitee.com/`],
  workable: (b) => [`https://apply.workable.com/${b}/`],
};
// Pictures that are nobody's logo, by the SHA-256 of the file.
const PLACEHOLDERS = new Set([
  "691877f4c8be49bbd6620a643ac977c04ad95951cf0a4bf7a011bddf0bdfefca", // "Your logo here" on a job board
  // WordPress's own logo, which every new WordPress site shows
  "c965a500f698483526faf92ac286047cecd825608cd1d83276de392b30a13a83",
  "7ebbf3f7075aa008a892b1ac497a2d847fcfbc7e760ecb2ee915d6e6e914bcd3",
  "e32a781621b00bff8f3a6841982f2ebde2245a9e225e82953c4c5821ba14aa27",
  "6bdb369337ac2496761c6f063bffea0aa6a91d4662279c399071a468251f51f0",
  "2c5afe10de3355423ed2a1eefb0d80e58feb862e980487890c869bafa544cc07",
  // Pictures of domain name shops and website builders, found on unrelated companies
  "d990cc3727f7db6f0b80c2eb7c53450f770151a52d7ac852f639fa7cd0341c3d",
  "0e1be88b1473008d3b9a5bd66ce676cedabdd578712a149100b37c9cc64ded16",
  "7b2b7138bd7587710fd79d4a16ff0158a84620f5af90d4e5ac3976faa1791b54",
  "856db649143d98dfbd37913101ef519e46d5f022049f943a1afb05f2ce8d3187",
  "5ad221193c6c1a704d836a7810924d46212a1a87439c10973b389faffc1a8f20",
  "ca5b0149f67daf8126ad2063c4e733519f91cd77f7e86d69c350adf49812effb",
  "cfe7012e619cad3303d88676776006bef3fcb7ec68e3b99b53eabce8b47fb38e",
  "043fefbb673873ac598f193e7560b6570dee9b01b3e2d9ee98504897726bcc67",
  "57677de07919ebf8437ed532471f09c1573fc872787665eb5cd97f4a4fefb821",
  "fba80a2b52ebd3a81655cc9494ef8046947a4f1fed9747b70470b5ec258dc2d9",
]);
const GUESS_TLDS = ["com", "io", "ai", "co", "app", "ca", "org"];

async function publicHost(host: string): Promise<boolean> {
  if (TEST_BASE) return true;
  try {
    const all = await lookup(host, { all: true });
    return all.length > 0 && all.every((r) => !privateAddress(r.address));
  } catch { return false; }
}

// Tests send every https address to the local stand-in: https://acme.com/x -> <ATS_TEST_URL>/web/acme.com/x
const wire = (u: URL) => (TEST_BASE ? `${TEST_BASE.replace(/\/$/, "")}/web/${u.host}${u.pathname}${u.search}` : u.toString());

// Reads at most `max` bytes. A page may be cut there (its icons are near the top); an image too big is refused.
async function readCapped(res: Response, max: number, cut: boolean): Promise<Uint8Array | null> {
  if ((!cut && Number(res.headers.get("content-length") ?? 0) > max) || !res.body) return null;
  const reader = res.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel();
      if (!cut) return null;
      parts.push(value.slice(0, value.length - (size - max)));
      size = max;
      break;
    }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

// GET with redirects followed by hand, each stop checked. Returns the final address and the body.
async function get(raw: string, max: number, fetchImpl: typeof fetch, cut = false, blocked?: (url: URL) => void): Promise<{ url: URL; type: string; body: Uint8Array } | null> {
  let url = safeUrl(raw);
  for (let hop = 0; url && hop < 5; hop++) {
    if (!(await publicHost(url.hostname))) return null;
    let res: Response;
    try {
      res = await fetchImpl(wire(url), {
        redirect: "manual",
        signal: AbortSignal.timeout(10_000),
        headers: { "User-Agent": "Mozilla/5.0 (compatible; Ocelot logo check; +https://joinocelot.com)", Accept: "text/html,image/*;q=0.9,*/*;q=0.8" },
      });
    } catch { return null; }
    if (res.status >= 300 && res.status < 400) {
      const next = res.headers.get("location");
      await res.body?.cancel();
      // A plain http address is asked for over https.
      url = next ? safeUrl(new URL(next, url).toString().replace(/^http:/, "https:")) : null;
      continue;
    }
    if (!res.ok) {
      if ([401, 403, 429].includes(res.status)) blocked?.(url);
      await res.body?.cancel();
      return null;
    }
    const body = await readCapped(res, max, cut);
    return body ? { url, type: (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase(), body } : null;
  }
  return null;
}

const text = (b: Uint8Array) => new TextDecoder().decode(b);

// The site's home page, null when it doesn't open, or "parked" when the address leads to nobody's website.
async function homePage(site: string, company: string, fetchImpl: typeof fetch, needTitle: boolean, blocked?: (url: URL) => void) {
  const page = await get(site, MAX_PAGE, fetchImpl, true, blocked);
  if (!page || !page.type.includes("html")) return null;
  const html = text(page.body);
  if (nobodysSite(page.url.hostname, company) || forSale(html, new URL(site).hostname)) return "parked" as const;
  if (needTitle) {
    const title = slugify(html.match(/<title[^>]*>([^<]{1,300})/i)?.[1] ?? "").replace(/-/g, "");
    const names = guessLabels(company).slice(0, 2).map((l) => l.replace(/-/g, "")).filter((n) => n.length >= 4);
    if (!names.some((n) => title.includes(n))) return null;
  }
  return { url: page.url, html };
}

type Best = { type: string; width: number; body: Uint8Array };

// The first picture that's big enough, or else the biggest small one. An .ico gives its largest PNG.
async function pickImage(urls: string[], fetchImpl: typeof fetch): Promise<Best | null> {
  let best: Best | null = null;
  for (const url of new Set(urls)) {
    const img = await get(url, MAX_IMAGE, fetchImpl);
    if (!img) continue;
    const body = pngFromIco(img.body) ?? img.body;
    const kind = imageKind(body);
    if (!kind || PLACEHOLDERS.has(createHash("sha256").update(body).digest("hex"))) continue;
    const width = kind.width ?? (body.length >= 1000 ? GOOD_SIDE : 0);
    if (width >= MIN_SIDE && width > (best?.width ?? 0)) best = { type: kind.type, width, body };
    if (width >= GOOD_SIDE) break;
  }
  return best;
}

async function siteIcon(site: { url: URL; html: string }, fetchImpl: typeof fetch): Promise<Best | null> {
  const host = site.url.hostname;
  return pickImage([
    ...iconsFromHome(site.html, site.url.toString()).slice(0, 4),
    `${site.url.origin}/apple-touch-icon.png`,
    `https://www.google.com/s2/favicons?domain=${host}&sz=128`,
    `${site.url.origin}/favicon.ico`,
    `https://icons.duckduckgo.com/ip3/${host}.ico`,
  ], fetchImpl);
}

export type FoundLogo = { website: string | null; type: string; ext: string; body: Uint8Array };
const found = (b: Best, site: URL | null): FoundLogo => ({ website: site ? `https://${siteHost(site.hostname)}` : null, type: b.type, ext: LOGO_TYPES[b.type], body: b.body });

export async function findLogo(name: string, provider: Provider, board: string, fetchImpl: typeof fetch = fetch, links: string[] = [], jobText = ""): Promise<FoundLogo | null> {
  // The board page: where it sends people, the site it links to and the logo it shows.
  let page: { url: URL; html: string } | null = null;
  const pages = isClassic(provider) ? BOARD_PAGES[provider]?.(board) ?? [] : [boardHome(provider, board)].filter((u): u is string => !!u);
  for (const url of pages) {
    const p = await get(url, MAX_PAGE, fetchImpl, true);
    if (p) { page = { url: p.url, html: text(p.body) }; break; }
  }
  const known = [...siteFromLinks(links)];
  if (page && !isAtsHost(page.url.hostname) && looksLikeCompany(page.url.hostname, name)) known.push(`https://${siteHost(page.url.hostname)}`);
  const linked = page && websiteFromBoardPage(page.html, name);
  if (linked) known.push(linked);
  const named = siteFromText(jobText, name);
  if (named) known.push(named);
  // A website in the company's name, or in the name its board gives its logo ("Ribbon.ai logo").
  const alts = page ? [...page.html.matchAll(/<img\b[^>]*\balt="([^"]{2,80}) logo"/gi)].map((m) => m[1]) : [];
  for (const n of [name, ...alts]) {
    const inName = siteInName(n);
    if (inName && looksLikeCompany(new URL(inName).hostname, name)) known.push(inName);
  }

  // 1. A known website. One that won't show us its home page still gets the icon search engines keep for it.
  let opened: URL | null = null; // a known website that opens, and shows no icon
  for (const site of [...new Set(known)].slice(0, 3)) {
    const page = await homePage(`${site}/`, name, fetchImpl, false);
    if (page === "parked") continue;
    if (page) opened ??= page.url;
    const home = page ?? { url: new URL(`${site}/`), html: "" };
    const icon = await siteIcon(home, fetchImpl);
    if (icon) return found(icon, home.url);
  }
  // 2. The logo on the job board.
  const boardLogo = page ? await pickImage(logosFromBoardPage(page.html, page.url.toString(), name).slice(0, 4), fetchImpl) : null;
  if (boardLogo && opened) return found(boardLogo, opened);
  const withoutSite = boardLogo ? found(boardLogo, null) : null;
  // 3. A guessed website whose title names the company, and that fits its job posts (for up to a minute).
  const stopAt = Date.now() + 60_000;
  const full = guessLabels(name)[0];
  let closed: URL | null = null; // <name>.com that turns robots away
  for (const tld of GUESS_TLDS) {
    for (const label of guessLabels(name).slice(0, 3)) {
      if (Date.now() > stopAt) return withoutSite;
      const exact = tld === "com" && label === full && full.length >= 5;
      const home = await homePage(`https://${label}.${tld}/`, name, fetchImpl, true, exact ? (u) => { closed = u; } : undefined);
      if (!home || home === "parked" || !(linksToBoard(home.html, provider, board) || siteFits(home.html, jobText, name, home.url.hostname, exact))) continue;
      const icon = boardLogo ?? await siteIcon(home, fetchImpl);
      if (icon) return found(icon, home.url);
    }
  }
  if (withoutSite) return withoutSite;
  // 4. The company's exact name as a .com that turns robots away (big companies often do): its search engine icon.
  if (closed) {
    const icon = await siteIcon({ url: closed, html: "" }, fetchImpl);
    if (icon) return found(icon, closed);
  }
  return null;
}

// Looks for one company's logo and website and saves them. Only fills what the company hasn't set.
export async function saveLogo(org: { org_id: string; name: string; provider: string; board: string }, fetchImpl: typeof fetch = fetch): Promise<boolean> {
  const db = createAdmin();
  let found: FoundLogo | null = null;
  try {
    const [{ data: jobs }, { data: posts }] = await Promise.all([
      db.from("jobs").select("apply_url, source_url").eq("org_id", org.org_id).limit(50),
      db.from("jobs").select("description").eq("org_id", org.org_id).eq("status", "published").limit(3),
    ]);
    const links = (jobs ?? []).flatMap((j) => [j.apply_url, j.source_url]).filter((u): u is string => !!u);
    found = await findLogo(org.name, org.provider as Provider, org.board, fetchImpl, links, (posts ?? []).map((p) => p.description).join("\n"));
  } catch (e) { console.error(`logo ${org.name} failed`, e); }
  await db.from("orgs").update({ logo_checked_at: new Date().toISOString() }).eq("id", org.org_id);
  if (!found) return false;
  if (found.website) await db.from("orgs").update({ website: found.website }).eq("id", org.org_id).is("website", null);
  const { data: has } = await db.from("orgs").select("logo_url").eq("id", org.org_id).single();
  if (has?.logo_url) return false; // it only needed a website
  const path = `${org.org_id}/board-logo.${found.ext}`;
  const { error } = await db.storage.from("logos").upload(path, found.body, { contentType: found.type, upsert: true });
  if (error) { console.error(`logo ${org.name} not saved`, error.message); return false; }
  const logo_url = `${db.storage.from("logos").getPublicUrl(path).data.publicUrl}?v=${Date.now().toString(36)}`;
  const { data } = await db.from("orgs").update({ logo_url }).eq("id", org.org_id).is("logo_url", null).select("id");
  return !!data?.length;
}

// One round (rounds.ts), beside the sync: every company due (up to 1,000), twelve at a time, for at most 8 minutes.
export async function runLogos(fetchImpl: typeof fetch = fetch, budgetMs = 480_000): Promise<number> {
  const { data: due, error } = await createAdmin().rpc("due_logos_and_sites", { p_limit: 1000 });
  if (error) throw error;
  const queue = [...(due ?? [])];
  const stopAt = Date.now() + budgetMs;
  let saved = 0;
  await Promise.all(Array.from({ length: 12 }, async () => {
    while (queue.length && Date.now() < stopAt) {
      const o = queue.shift()!;
      if (await saveLogo(o, fetchImpl)) saved++;
    }
  }));
  return saved;
}
