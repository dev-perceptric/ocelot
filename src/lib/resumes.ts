// Résumé files: PDF or Word (.docx), up to 5 MB, at resumes/<user id>/<random id>.<ext>.

import { CATEGORIES } from "./taxonomy.ts";

export const RESUME_MAX = 5 * 1024 * 1024;
export const PDF = "application/pdf";
export const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
export type ResumeType = typeof PDF | typeof DOCX;
export const RESUME_TYPES: Record<ResumeType, string> = { [PDF]: "PDF", [DOCX]: "Word" };
export const RESUME_EXT: Record<ResumeType, string> = { [PDF]: "pdf", [DOCX]: "docx" };

const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0));
const startsWith = (b: Uint8Array, sig: number[]) => sig.every((x, i) => b[i] === x);
function contains(b: Uint8Array, needle: number[]) {
  outer: for (let i = 0; i <= b.length - needle.length; i++) {
    for (let j = 0; j < needle.length; j++) if (b[i + j] !== needle[j]) continue outer;
    return true;
  }
  return false;
}

// What the file really is, from its bytes. A Word file is a zip whose file list names word/document.xml;
// any other zip, or a renamed file, is null.
export function sniffResume(b: Uint8Array): ResumeType | null {
  if (startsWith(b, ascii("%PDF-"))) return PDF;
  if (startsWith(b, [0x50, 0x4b, 0x03, 0x04]) && contains(b, ascii("[Content_Types].xml")) && contains(b, ascii("word/document.xml"))) return DOCX;
  return null;
}

// Only a path the browser could have made for this person: their folder, a random id, a known ending.
export function isResumePath(path: string, userId: string) {
  return new RegExp(`^${userId}/[0-9a-f-]{36}\\.(pdf|docx)$`).test(path);
}

// "Hoa Nguyen CV (2026).pdf" -> "Hoa Nguyen CV (2026)"
export function resumeName(fileName: string) {
  const name = fileName.replace(/\.(pdf|docx)$/i, "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 120);
  return name || "Résumé";
}

export function fileSize(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

// ---------- Matching résumés to jobs (docs/m8-resumes-and-status.md) ----------

const AREA_NAME: Record<string, string> = Object.fromEntries(CATEGORIES.map((c) => [c.slug, c.name]));
export const areaName = (slug: string) => AREA_NAME[slug] ?? slug;
export const isArea = (slug: unknown): slug is string => typeof slug === "string" && slug in AREA_NAME;

// A résumé as the pickers see it: its job areas, whether it's the default, and when it was added.
export type ResumeChoice = { id: string; name: string; areas: string[]; isDefault: boolean; created_at: string };
export type Pick = { id: string; name: string; why: "area" | "default" | "newest"; area: string | null };

// The résumé for a job: one tagged for the job's area, then the default, then the newest.
// Among several tagged for the area, the default wins, then the newest.
export function pickResume(list: ResumeChoice[], area: string | null): Pick | null {
  if (!list.length) return null;
  const newest = [...list].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const tagged = area ? newest.filter((r) => r.areas.includes(area)) : [];
  if (tagged.length) {
    const r = tagged.find((x) => x.isDefault) ?? tagged[0];
    return { id: r.id, name: r.name, why: "area", area };
  }
  const def = newest.find((r) => r.isDefault);
  if (def) return { id: def.id, name: def.name, why: "default", area: null };
  return { id: newest[0].id, name: newest[0].name, why: "newest", area: null };
}

// "tagged for Marketing", "your default", "your newest"
export function pickReason(p: Pick): string {
  if (p.why === "area" && p.area) return `tagged for ${areaName(p.area)}`;
  return p.why === "default" ? "your default" : "your newest";
}

// ---------- How each résumé did ----------

// How far a card got: Saved 0, Applied 1, Interviewing 2, Offer 3, Accepted 4. Rejected, withdrawn and archived
// cards keep the furthest stage they reached before, from their history.
const RANK: Record<string, number> = { saved: 0, applied: 1, interviewing: 2, offer: 3, accepted: 4 };
export type ResumeStats = { sent: number; interviews: number; offers: number };
type CardRow = { id: string; resume_id: string | null; stage: string; applied_at: string | null };

export function resumeResults(cards: CardRow[], stageEvents: { item_id: string; detail: unknown }[], interviewCards: Iterable<string> = []): Map<string, ResumeStats> {
  const reached = new Map<string, number>();
  const bump = (id: string, stage: unknown) => {
    const r = typeof stage === "string" ? RANK[stage] : undefined;
    if (r !== undefined && r > (reached.get(id) ?? 0)) reached.set(id, r);
  };
  for (const c of cards) bump(c.id, c.stage);
  for (const e of stageEvents) bump(e.item_id, (e.detail as { to?: unknown } | null)?.to);
  const interviewed = new Set(interviewCards);
  const out = new Map<string, ResumeStats>();
  for (const c of cards) {
    if (!c.resume_id) continue;
    const r = reached.get(c.id) ?? 0;
    const sent = r >= 1 || Boolean(c.applied_at);
    if (!sent) continue;
    const s = out.get(c.resume_id) ?? { sent: 0, interviews: 0, offers: 0 };
    s.sent++;
    if (r >= 2 || interviewed.has(c.id)) s.interviews++;
    if (r >= 3) s.offers++;
    out.set(c.resume_id, s);
  }
  return out;
}

// The résumé with the best interview rate, once it has gone to at least 3 jobs. A tie has no winner.
export function bestResume(stats: Map<string, ResumeStats>): string | null {
  const rated = [...stats].filter(([, s]) => s.sent >= 3).map(([id, s]) => ({ id, rate: s.interviews / s.sent }))
    .sort((a, b) => b.rate - a.rate);
  if (!rated.length || rated[0].rate === 0) return null;
  return rated[1] && rated[1].rate === rated[0].rate ? null : rated[0].id;
}

// A résumé added over six months ago is worth a fresh look before it goes out again.
export const isOld = (createdAt: string, now = Date.now()) => now - new Date(createdAt).getTime() > 182 * 86_400_000;
