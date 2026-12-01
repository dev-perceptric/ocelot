import "server-only";
import { SITE_URL } from "@/lib/env";
import { createAdmin } from "@/lib/supabase/server";
import { queueEmail } from "./send";
import { interviewInvite, interviewPicked, newApplicant, stageUpdate, STAGE_EMAIL, type StageEmail } from "./templates";
import { DEFAULT_TZ, validTimeZone } from "@/lib/profile";

// Emails about applications. Callers pass only ids the person was just allowed to change (the row rules
// decided that), so reading names and addresses with the service role here is safe.

// Stage emails wait this long, so a mis-click moved back in time never reaches the candidate.
export const STAGE_EMAIL_DELAY_MINUTES = 10;

const one = <T,>(v: unknown) => (Array.isArray(v) ? v[0] : v) as T | null;

export async function emailNewApplicant(applicationId: string) {
  const db = createAdmin();
  const { data: app } = await db.from("applications").select("id, org_id, snapshot, job:jobs(title), org:orgs(name, agency_id)").eq("id", applicationId).single();
  if (!app) return;
  // The company's own team, and the staff of the agency that manages it. Each person once.
  const agencyId = one<{ agency_id: string | null }>(app.org)?.agency_id ?? null;
  const [{ data: team }, { data: staff }] = await Promise.all([
    db.from("org_members").select("user_id, profile:profiles(email)").eq("org_id", app.org_id),
    agencyId ? db.from("agency_members").select("user_id, profile:profiles(email)").eq("agency_id", agencyId) : Promise.resolve({ data: [] }),
  ]);
  const members = [...(team ?? []), ...(staff ?? [])].filter((m, i, all) => all.findIndex((x) => x.user_id === m.user_id) === i);
  const name = (app.snapshot as { name?: string })?.name ?? "Someone";
  const job = one<{ title: string }>(app.job)?.title ?? "your job";
  const company = one<{ name: string }>(app.org)?.name ?? "your company";
  for (const m of members) {
    const to = one<{ email: string | null }>(m.profile)?.email;
    if (!to) continue;
    await queueEmail({ to, userId: m.user_id, kind: "new_applicant",
      email: newApplicant({ company, job, name, url: `${SITE_URL}/employer/applicants/${app.id}`, siteUrl: SITE_URL }) });
  }
}

// note: the company's own words, sent with a rejection (docs/m10-hiring.md, part 3).
export async function emailStageChange(applicationIds: string[], stage: string, note: string | null = null) {
  if (!applicationIds.length || !(STAGE_EMAIL as readonly string[]).includes(stage)) return;
  const db = createAdmin();
  const { data: apps } = await db.from("applications").select("id, candidate_id, agency_name, job:jobs(title), org:orgs(name)")
    .in("id", applicationIds).eq("hiring_stage", stage).not("candidate_id", "is", null);
  const runAt = new Date(Date.now() + STAGE_EMAIL_DELAY_MINUTES * 60_000);
  for (const a of apps ?? []) {
    const [{ data: profile }, { data: card }] = await Promise.all([
      db.from("profiles").select("email").eq("id", a.candidate_id!).maybeSingle(),
      db.from("tracker_items").select("id").eq("application_id", a.id).maybeSingle(),
    ]);
    if (!profile?.email) continue;
    await queueEmail({
      to: profile.email, userId: a.candidate_id, kind: `stage_${stage}`, runAt, onlyIfStage: { application_id: a.id, stage },
      email: stageUpdate({
        company: one<{ name: string }>(a.org)?.name ?? "The company", job: one<{ title: string }>(a.job)?.title ?? "the job",
        stage: stage as StageEmail, cardUrl: `${SITE_URL}/app/tracker${card ? `/${card.id}` : ""}`, siteUrl: SITE_URL, agency: a.agency_name, note,
      }),
    });
  }
}

// ---------- Interview invites (docs/m10-hiring.md, part 4) ----------

const slotLabel = (iso: string, tz: string) => new Date(iso).toLocaleString("en-GB", { timeZone: tz, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const zone = (tz: string | null | undefined) => (tz && validTimeZone(tz) ? tz : DEFAULT_TZ);

// To the candidate, with the times in their own time zone.
export async function emailInterviewInvite(inviteId: string) {
  const db = createAdmin();
  const { data: inv } = await db.from("interview_invites").select("id, slots, minutes, message, application_id").eq("id", inviteId).single();
  if (!inv) return;
  const { data: a } = await db.from("applications").select("id, candidate_id, agency_name, job:jobs(title), org:orgs(name)").eq("id", inv.application_id).single();
  if (!a?.candidate_id) return;
  const [{ data: profile }, { data: card }] = await Promise.all([
    db.from("profiles").select("email, time_zone").eq("id", a.candidate_id).maybeSingle(),
    db.from("tracker_items").select("id").eq("application_id", a.id).maybeSingle(),
  ]);
  if (!profile?.email) return;
  const tz = zone(profile.time_zone);
  await queueEmail({
    to: profile.email, userId: a.candidate_id, kind: "interview_invite",
    email: interviewInvite({
      company: one<{ name: string }>(a.org)?.name ?? "The company", job: one<{ title: string }>(a.job)?.title ?? "the job",
      times: inv.slots.map((t) => `${slotLabel(t, tz)} (${tz.replace(/_/g, " ")})`), minutes: inv.minutes, message: inv.message,
      cardUrl: `${SITE_URL}/app/tracker${card ? `/${card.id}` : ""}`, siteUrl: SITE_URL, agency: a.agency_name,
    }),
  });
}

// To the company's team (and its agency's staff), each in their own time zone.
export async function emailInterviewPicked(inviteId: string) {
  const db = createAdmin();
  const { data: inv } = await db.from("interview_invites").select("id, chosen_slot, application_id, org_id").eq("id", inviteId).single();
  if (!inv?.chosen_slot) return;
  const { data: a } = await db.from("applications").select("id, snapshot, job:jobs(title), org:orgs(agency_id)").eq("id", inv.application_id).single();
  if (!a) return;
  const agencyId = one<{ agency_id: string | null }>(a.org)?.agency_id ?? null;
  const [{ data: team }, { data: staff }] = await Promise.all([
    db.from("org_members").select("user_id, profile:profiles(email, time_zone)").eq("org_id", inv.org_id),
    agencyId ? db.from("agency_members").select("user_id, profile:profiles(email, time_zone)").eq("agency_id", agencyId) : Promise.resolve({ data: [] }),
  ]);
  const members = [...(team ?? []), ...(staff ?? [])].filter((m, i, all) => all.findIndex((x) => x.user_id === m.user_id) === i);
  const name = (a.snapshot as { name?: string })?.name ?? "The candidate";
  const job = one<{ title: string }>(a.job)?.title ?? "your job";
  for (const m of members) {
    const pr = one<{ email: string | null; time_zone: string | null }>(m.profile);
    if (!pr?.email) continue;
    const tz = zone(pr.time_zone);
    await queueEmail({ to: pr.email, userId: m.user_id, kind: "interview_picked",
      email: interviewPicked({ name, job, when: `${slotLabel(inv.chosen_slot, tz)} (${tz.replace(/_/g, " ")})`, url: `${SITE_URL}/employer/applicants/${a.id}`, siteUrl: SITE_URL }) });
  }
}
