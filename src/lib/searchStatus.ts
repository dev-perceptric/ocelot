// Where a person's job search stands (docs/m8-resumes-and-status.md, part 2). Private: only they see it.
// Plain values, so tests and the browser can load them.

export const SEARCH_STATUSES = [
  { value: "active", label: "Actively looking", line: "Job alerts as you set them, daily or weekly." },
  { value: "open", label: "Open to offers", line: "Job alerts at most once a week." },
  { value: "paused", label: "Paused", line: "No job alerts. Your tracker stays as it is." },
  { value: "hired", label: "Got a job", line: "No job alerts. Tidy up your open cards." },
] as const;

export type SearchStatus = (typeof SEARCH_STATUSES)[number]["value"];

export const isSearchStatus = (s: unknown): s is SearchStatus => SEARCH_STATUSES.some((x) => x.value === s);
export const statusLabel = (s: SearchStatus) => SEARCH_STATUSES.find((x) => x.value === s)!.label;
export const statusLine = (s: SearchStatus) => SEARCH_STATUSES.find((x) => x.value === s)!.line;
export const readStatus = (s: unknown): SearchStatus => (isSearchStatus(s) ? s : "active");

// What a saved search's emails do under this status, for Settings.
export function alertNote(status: SearchStatus): string | null {
  if (status === "open") return "You're open to offers, so daily alerts come once a week.";
  if (status === "paused") return "Your search is paused, so no job alerts go out.";
  if (status === "hired") return "You got a job, so no job alerts go out.";
  return null;
}

// Cards still in play: Saved, Applied, Interviewing and Offer. Accepted, Rejected, Withdrawn and Archived are done.
export const OPEN_CARD_STAGES = ["saved", "applied", "interviewing", "offer"] as const;
