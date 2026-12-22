// What a sync does with a board's list: which jobs to open, and which live ones have left. Plain functions with no
// app imports, so tests can load them.

// How a job on a board's list is told apart. Workday's list has no job id, only the address of the job's page, so
// its jobs are matched by that address ("/job/Austin/Account-Executive_JR1"); the others by their id.
export const workdayRef = (url: string) => {
  const path = url.slice(Math.max(0, url.indexOf("/job/"))).split(/[?#]/)[0];
  try { return decodeURIComponent(path); } catch { return path; }
};
export const savedRef = (provider: string, job: { external_id: string | null; apply_url: string | null }) =>
  provider === "workday" ? workdayRef(job.apply_url ?? "") : job.external_id ?? "";
// The number at the end of a Workday address stays the same when the job gets a new title or place.
const number = (ref: string) => ref.split("/").pop()!.replace(/^[^_]*_/, "");

// Boards that need a page opened per job are opened once, then looked at again every two weeks for edits. Each job
// has its own day, worked out from its name, so nothing has to be saved and the work spreads evenly.
export const RECHECK_DAYS = 14;
export function recheckNow(ref: string, now: number, syncHours: number): boolean {
  const slots = Math.max(1, Math.round((RECHECK_DAYS * 24) / syncHours));
  let h = 0;
  for (const ch of ref) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % slots === Math.floor(now / (syncHours * 3_600_000)) % slots;
}

export type Live = { id: string; ref: string; external_id: string | null; status: string };
// Live jobs that left the board. When the whole list couldn't be read, none: a job we didn't see may still be there.
export function goneFrom(live: Live[], read: { listed: string[]; complete: boolean; waiting: string[] }, opened: Set<string>): Live[] {
  if (!read.complete) return [];
  const listed = new Set(read.listed);
  // A listed job that isn't open yet can be a live one under a new title.
  const unread = new Set(read.waiting.map(number));
  return live.filter((j) => j.status === "published" && !listed.has(j.ref) && !opened.has(j.external_id ?? "") && !unread.has(number(j.ref)));
}
