// The hiring overview (docs/m10-hiring.md, part 1): what needs the company's attention, how its jobs are doing, and
// the first steps for a new company. Plain functions, so tests can load them.

export type OverviewJob = {
  id: string; title: string; status: string; expires_at: string | null; review_note: string | null;
  salary_min: number | null; salary_max: number | null; apply_method: string;
};
export type JobStat = { job_id: string; views: number; views_week: number; applies: number; new_applies: number };
export type Need = { kind: "new" | "fix" | "closing" | "pay" | "interview"; jobId: string; text: string; strong: string; href?: string };

const DAY = 86_400_000;
export const daysLeft = (expiresAt: string | null, now = Date.now()) => (expiresAt ? Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now) / DAY)) : null);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// Most urgent first: applicants waiting, jobs sent back by review, jobs about to close, live jobs with no pay.
export function needs(jobs: OverviewJob[], stats: Map<string, JobStat>, now = Date.now()): Need[] {
  const out: Need[] = [];
  for (const j of jobs) {
    const s = stats.get(j.id);
    if (s?.new_applies) out.push({ kind: "new", jobId: j.id, strong: `${plural(s.new_applies, "new applicant", "new applicants")}`, text: ` for ${j.title}` });
  }
  for (const j of jobs) if (j.status === "rejected") out.push({ kind: "fix", jobId: j.id, strong: `${j.title} needs an update`, text: j.review_note ? ` before it can go live: ${j.review_note}` : " before it can go live." });
  for (const j of jobs) {
    const left = j.status === "published" ? daysLeft(j.expires_at, now) : null;
    if (left !== null && left <= 7) out.push({ kind: "closing", jobId: j.id, strong: `${j.title} closes ${left === 0 ? "today" : left === 1 ? "tomorrow" : `in ${left} days`}`, text: `. ${plural(stats.get(j.id)?.applies ?? 0, "applicant", "applicants")} so far.` });
  }
  for (const j of jobs) if (j.status === "published" && j.salary_min === null && j.salary_max === null) out.push({ kind: "pay", jobId: j.id, strong: `${j.title} shows no pay`, text: ". People who filter by pay don't see it." });
  return out;
}

// Applies per 100 views, to one decimal; null until a job has 20 views, so a handful of views doesn't mislead.
export function applyRate(s: JobStat | undefined): string | null {
  if (!s || s.views < 20) return null;
  return (Math.round((s.applies / s.views) * 1000) / 10).toFixed(1);
}

// Average time from applying to the company's first move, over applications with one. Null with none.
export function firstReply(apps: { id: string; submitted_at: string }[], firstMoves: Map<string, string>): number | null {
  const waits = apps.flatMap((a) => {
    const m = firstMoves.get(a.id);
    return m ? [Math.max(0, new Date(m).getTime() - new Date(a.submitted_at).getTime())] : [];
  });
  return waits.length ? waits.reduce((x, y) => x + y, 0) / waits.length : null;
}
export const replyLabel = (ms: number | null) => (ms === null ? "None yet" : ms < DAY ? `${Math.max(1, Math.round(ms / 3_600_000))} hours` : `${(ms / DAY).toFixed(1)} days`);

export type Step = { key: "about" | "email" | "job" | "team"; title: string; line: string; href: string; done: boolean };
export function firstSteps(o: { logo: boolean; about: boolean; emailVerified: boolean; jobs: number; members: number }): Step[] {
  return [
    { key: "about", title: "Add your logo and a short about", line: "They show on every job and on your company page.", href: "/employer/company", done: o.logo && o.about },
    { key: "email", title: "Verify your work email", line: "Adds \"Email verified\" to your jobs.", href: "/employer/company", done: o.emailVerified },
    { key: "job", title: "Post your first job", line: "Ocelot reviews it, then it's live for 30 days.", href: "/employer/jobs/new", done: o.jobs > 0 },
    { key: "team", title: "Invite a teammate", line: "They can review applicants and keep notes with you.", href: "/employer/team", done: o.members > 1 },
  ];
}

// Crawlers and link previews don't count as views.
export const isBot = (ua: string | null) => !ua || /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|curl|wget|python|headless/i.test(ua);
