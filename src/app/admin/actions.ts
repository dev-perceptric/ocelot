"use server";

import { revalidatePath, updateTag } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin";
import { createAdmin } from "@/lib/supabase/server";
import { refundPart, refundPayment, stripeEnv } from "@/lib/stripe";
import { PROVIDERS, feedUrl, isClassic, parseBoardLink } from "@/lib/ats/boards";
import { syncSource } from "@/lib/ats/sync";
import { queueEmail } from "@/lib/email/send";
import { dataInvite, updateCopies } from "@/lib/email/templates";
import { SITE_URL } from "@/lib/env";
import { slugify } from "@/lib/jobs";
import { COUNTRIES } from "@/lib/places";

type Result = { ok: boolean; message?: string };
const done = (paths: string[]): Result => { paths.forEach((p) => revalidatePath(p)); return { ok: true }; };

// ---------- Companies ----------

export async function verifyCompany(orgId: string, note: string): Promise<Result> {
  const { user } = await requireAdmin();
  if (!note.trim()) return { ok: false, message: "Say what you checked." };
  const { error } = await createAdmin().from("orgs")
    .update({ business_verified_at: new Date().toISOString(), business_verified_note: note.trim() }).eq("id", orgId);
  if (error) return { ok: false, message: error.message };
  await audit(user.id, "company.verify", { table: "orgs", id: orgId }, { note: note.trim() });
  return done([`/admin/companies/${orgId}`, "/admin/companies"]);
}

export async function unverifyCompany(orgId: string): Promise<Result> {
  const { user } = await requireAdmin();
  const { error } = await createAdmin().from("orgs").update({ business_verified_at: null, business_verified_note: null }).eq("id", orgId);
  if (error) return { ok: false, message: error.message };
  await audit(user.id, "company.unverify", { table: "orgs", id: orgId });
  return done([`/admin/companies/${orgId}`, "/admin/companies"]);
}

export async function setTrusted(orgId: string, trusted: boolean): Promise<Result> {
  const { user } = await requireAdmin();
  const { error } = await createAdmin().from("orgs").update({ trusted }).eq("id", orgId);
  if (error) return { ok: false, message: error.message };
  await audit(user.id, trusted ? "company.trust" : "company.untrust", { table: "orgs", id: orgId });
  return done([`/admin/companies/${orgId}`]);
}

export async function suspendCompany(orgId: string, reason: string): Promise<Result> {
  const { user } = await requireAdmin();
  if (!reason.trim()) return { ok: false, message: "Give a reason." };
  const { error } = await createAdmin().from("orgs")
    .update({ suspended_at: new Date().toISOString(), suspended_reason: reason.trim() }).eq("id", orgId);
  if (error) return { ok: false, message: error.message };
  await audit(user.id, "company.suspend", { table: "orgs", id: orgId }, { reason: reason.trim() });
  return done([`/admin/companies/${orgId}`, "/admin/companies", "/jobs", "/"]);
}

export async function unsuspendCompany(orgId: string): Promise<Result> {
  const { user } = await requireAdmin();
  const { error } = await createAdmin().from("orgs").update({ suspended_at: null, suspended_reason: null, suspended_by_agency: false }).eq("id", orgId);
  if (error) return { ok: false, message: error.message };
  await audit(user.id, "company.unsuspend", { table: "orgs", id: orgId });
  return done([`/admin/companies/${orgId}`, "/admin/companies", "/jobs", "/"]);
}

// ---------- Agencies ----------

export async function verifyAgency(agencyId: string, note: string): Promise<Result> {
  const { user } = await requireAdmin();
  if (!note.trim()) return { ok: false, message: "Say what you checked." };
  const { error } = await createAdmin().from("agencies")
    .update({ business_verified_at: new Date().toISOString(), business_verified_note: note.trim() }).eq("id", agencyId);
  if (error) return { ok: false, message: error.message };
  await audit(user.id, "agency.verify", { table: "agencies", id: agencyId }, { note: note.trim() });
  return done([`/admin/agencies/${agencyId}`, "/admin/agencies"]);
}

export async function unverifyAgency(agencyId: string): Promise<Result> {
  const { user } = await requireAdmin();
  const { error } = await createAdmin().from("agencies").update({ business_verified_at: null, business_verified_note: null }).eq("id", agencyId);
  if (error) return { ok: false, message: error.message };
  await audit(user.id, "agency.unverify", { table: "agencies", id: agencyId });
  return done([`/admin/agencies/${agencyId}`, "/admin/agencies"]);
}

// Suspends the agency and every client with it (suspend_agency, 039_agencies.sql): their jobs leave public pages.
export async function suspendAgency(agencyId: string, reason: string): Promise<Result> {
  const { user } = await requireAdmin();
  if (reason.trim().length < 5) return { ok: false, message: "Give a reason." };
  const { error } = await createAdmin().rpc("suspend_agency", { p_agency: agencyId, p_reason: reason.trim() });
  if (error) return { ok: false, message: error.message };
  await audit(user.id, "agency.suspend", { table: "agencies", id: agencyId }, { reason: reason.trim() });
  return done([`/admin/agencies/${agencyId}`, "/admin/agencies", "/admin/companies", "/jobs", "/"]);
}

// Lifts it, and the client suspensions that came from it. A company an admin suspended on its own stays suspended.
export async function unsuspendAgency(agencyId: string): Promise<Result> {
  const { user } = await requireAdmin();
  const { error } = await createAdmin().rpc("unsuspend_agency", { p_agency: agencyId });
  if (error) return { ok: false, message: error.message };
  await audit(user.id, "agency.unsuspend", { table: "agencies", id: agencyId });
  return done([`/admin/agencies/${agencyId}`, "/admin/agencies", "/admin/companies", "/jobs", "/"]);
}

export async function grantAgencyCredits(agencyId: string, count: number): Promise<Result> {
  const { user } = await requireAdmin();
  if (!Number.isInteger(count) || count < 1 || count > 50) return { ok: false, message: "Give between 1 and 50 credits." };
  const { error } = await createAdmin().rpc("grant_agency_credits", { p_agency: agencyId, p_count: count, p_admin: user.id });
  if (error) return { ok: false, message: error.message };
  await audit(user.id, "billing.grant_agency_credits", { table: "agencies", id: agencyId }, { count });
  return done([`/admin/agencies/${agencyId}`]);
}

// ---------- People ----------

export async function suspendPerson(userId: string, reason: string): Promise<Result> {
  const { user } = await requireAdmin();
  if (userId === user.id) return { ok: false, message: "You can't suspend yourself." };
  if (!reason.trim()) return { ok: false, message: "Give a reason." };
  const db = createAdmin();
  if ((await db.from("platform_admins").select("user_id").eq("user_id", userId).maybeSingle()).data) {
    return { ok: false, message: "Remove their admin access first." };
  }
  // Supabase stops their sign-in and refresh for the ban period (100 years: until lifted).
  const { error } = await db.auth.admin.updateUserById(userId, { ban_duration: "876000h" });
  if (error) return { ok: false, message: error.message };
  await audit(user.id, "person.suspend", { table: "auth.users", id: userId }, { reason: reason.trim() });
  return done([`/admin/people/${userId}`, "/admin/people"]);
}

export async function unsuspendPerson(userId: string): Promise<Result> {
  const { user } = await requireAdmin();
  const { error } = await createAdmin().auth.admin.updateUserById(userId, { ban_duration: "none" });
  if (error) return { ok: false, message: error.message };
  await audit(user.id, "person.unsuspend", { table: "auth.users", id: userId });
  return done([`/admin/people/${userId}`, "/admin/people"]);
}

// ---------- Queue ----------

export async function retryTask(id: number): Promise<Result> {
  const { user } = await requireAdmin();
  const { error } = await createAdmin().from("jobs_queue")
    .update({ done_at: null, locked_at: null, attempts: 0, error: null, run_at: new Date().toISOString() }).eq("id", id);
  if (error) return { ok: false, message: error.message };
  await audit(user.id, "queue.retry", { table: "jobs_queue", id: null }, { task: id });
  return done(["/admin/queue"]);
}

// ---------- Reports ----------

export async function handleReport(id: string, status: "actioned" | "dismissed", note: string): Promise<Result> {
  const { user } = await requireAdmin();
  const { error } = await createAdmin().from("reports")
    .update({ status, admin_note: note.trim() || null, handled_by: user.id, handled_at: new Date().toISOString() }).eq("id", id);
  if (error) return { ok: false, message: error.message };
  await audit(user.id, `report.${status}`, { table: "reports", id }, note.trim() ? { note: note.trim() } : {});
  return done(["/admin/reports", "/admin"]);
}

// ---------- Billing ----------

export async function setPayments(on: boolean): Promise<Result> {
  const { user } = await requireAdmin();
  if (on && (!process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_WEBHOOK_SECRET)) {
    return { ok: false, message: "Set STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET first (docs/setup.md)." };
  }
  const { error } = await createAdmin().rpc("set_payments", { p_on: on });
  if (error) return { ok: false, message: error.message };
  await audit(user.id, on ? "billing.payments_on" : "billing.payments_off", { table: "app_settings", id: null });
  return done(["/admin/billing"]);
}

// Opens or closes new sign-ups for the API. Accounts and keys that already exist keep working either way.
export async function setDataOpen(on: boolean): Promise<Result> {
  const { user } = await requireAdmin();
  const { error } = await createAdmin().from("app_settings").update({ data_open: on }).eq("id", true);
  if (error) return { ok: false, message: error.message };
  await audit(user.id, on ? "data.signups_on" : "data.signups_off", { table: "app_settings", id: null });
  return done(["/admin/data", "/pricing"]);
}

// Opens or closes the sale of credits for the jobs API to everyone. The pricing page follows it.
export async function setDataSales(on: boolean): Promise<Result> {
  const { user } = await requireAdmin();
  if (on && (!process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_WEBHOOK_SECRET)) {
    return { ok: false, message: "Set STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET first (docs/setup.md)." };
  }
  const { error } = await createAdmin().from("app_settings").update({ data_sales: on }).eq("id", true);
  if (error) return { ok: false, message: error.message };
  await audit(user.id, on ? "data.sales_on" : "data.sales_off", { table: "app_settings", id: null });
  return done(["/admin/data", "/pricing"]);
}

// Takes the credits back first, so they can't be spent while Stripe returns the money. When Stripe doesn't answer, the
// order waits on "refunding" and the same button tries again.
export async function refundPack(orderId: string): Promise<Result> {
  const { user } = await requireAdmin();
  const db = createAdmin();
  const { data: back, error } = await db.rpc("begin_data_refund", { p_order: orderId }).maybeSingle();
  if (error || !back) return { ok: false, message: error?.message ?? "This order can't be refunded." };
  // No amount: nobody used the pack, so everything Stripe took goes back.
  const cents = back.cents as number | null;
  try {
    if (cents === null) await refundPayment(stripeEnv(), back.payment);
    else await refundPart(stripeEnv(), { payment: back.payment, cents, orderId });
  } catch (e) {
    revalidatePath("/admin/data");
    return { ok: false, message: `The credits are taken back, but Stripe didn't return the money yet (${e instanceof Error ? e.message : "no answer"}). Press Refund again.` };
  }
  const { error: notDone } = await db.rpc("finish_data_refund", { p_order: orderId });
  if (notDone) return { ok: false, message: `Stripe returned the money, but the order didn't update. Press Refund again. ${notDone.message}` };
  await audit(user.id, "data.refund", { table: "data_orders", id: orderId }, { credits: back.credits, ...(cents === null ? {} : { cents }) });
  return done(["/admin/data"]);
}

export async function grantCredits(orgId: string, count: number): Promise<Result> {
  const { user } = await requireAdmin();
  if (!Number.isInteger(count) || count < 1 || count > 20) return { ok: false, message: "Give between 1 and 20 credits." };
  const { error } = await createAdmin().rpc("grant_credits", { p_org: orgId, p_count: count, p_admin: user.id });
  if (error) return { ok: false, message: error.message };
  await audit(user.id, "billing.grant_credits", { table: "orgs", id: orgId }, { count });
  return done([`/admin/companies/${orgId}`]);
}

// Refunds through Stripe first, then removes the credit. Only for listings that never went live.
export async function refundOrder(orderId: string): Promise<Result> {
  const { user } = await requireAdmin();
  const db = createAdmin();
  const { data: ok } = await db.rpc("can_refund", { p_order: orderId });
  if (!ok) return { ok: false, message: "This order can't be refunded. Its listing went live or it isn't paid." };
  const { data: order } = await db.from("orders").select("stripe_payment_intent, amount_cents").eq("id", orderId).single();
  if (order?.stripe_payment_intent) {
    try {
      await refundPayment(stripeEnv(), order.stripe_payment_intent);
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : "Stripe didn't refund it." };
    }
  }
  const { error } = await db.rpc("refund_order", { p_order: orderId });
  if (error) return { ok: false, message: `Stripe refunded it, but the order didn't update: ${error.message}` };
  await audit(user.id, "billing.refund", { table: "orders", id: orderId }, { amount_cents: order?.amount_cents });
  return done(["/admin/billing"]);
}

// ---------- Job boards ----------

export type SourceState = { error?: string; done?: string };

// Adds a company's public job board. Checks the board loads first, then makes the company if it's new,
// saves the board and runs the first sync.
export async function addSource(_: SourceState, form: FormData): Promise<SourceState> {
  const { user } = await requireAdmin();
  const link = parseBoardLink(String(form.get("link") ?? ""));
  if (!link) return { error: "Paste a job board link from Greenhouse, Lever, Ashby, SmartRecruiters, Recruitee or Workable." };
  const countries = form.getAll("countries").map(String).filter((c) => COUNTRIES.some((k) => k.country_code === c));
  if (!countries.length) return { error: "Choose at least one country." };
  const orgId = String(form.get("org_id") ?? "");
  const newName = String(form.get("company") ?? "").trim();
  if (!orgId && !newName) return { error: "Choose a company or name a new one." };
  const db = createAdmin();
  const { data: dup } = await db.from("job_sources").select("id").eq("provider", link.provider).eq("board", link.board).maybeSingle();
  if (dup) return { error: "This board is already added." };
  // Boards with one feed are checked first; the others are checked by their first sync.
  if (isClassic(link.provider)) try {
    const res = await fetch(feedUrl(link.provider, link.board, process.env.ATS_TEST_URL), { signal: AbortSignal.timeout(20_000) });
    if (!res.ok) return { error: res.status === 404 ? "That board wasn't found. Check the link." : `The board answered ${res.status}. Try again later.` };
  } catch {
    return { error: "The board didn't answer. Try again later." };
  }

  let org = orgId;
  if (!org) {
    if (newName.length > 120) return { error: "Keep the company name under 120 characters." };
    const base = slugify(newName) || "company";
    const { data: taken } = await db.from("orgs").select("slug").like("slug", `${base}%`);
    const used = new Set((taken ?? []).map((t) => t.slug));
    let slug = base;
    for (let i = 2; used.has(slug); i++) slug = `${base}-${i}`;
    const { data: made, error } = await db.from("orgs").insert({ name: newName, slug, created_by: user.id }).select("id").single();
    if (error || !made) return { error: error?.message ?? "The company didn't save." };
    org = made.id;
    await audit(user.id, "company.create_for_board", { table: "orgs", id: org }, { name: newName });
  }
  const { data: src, error } = await db.from("job_sources").insert({
    org_id: org, provider: link.provider, board: link.board, countries, niche_only: form.get("niche_only") === "on", created_by: user.id,
  }).select("*").single();
  if (error || !src) return { error: error?.message ?? "The board didn't save." };
  await audit(user.id, "board.add", { table: "job_sources", id: src.id }, { provider: link.provider, board: link.board });
  revalidatePath("/admin/sources");
  try {
    const r = await syncSource(src, { openNew: 40 }); // a person is waiting: the hourly run opens the rest
    return { done: `${PROVIDERS[link.provider].name} board added. ${r.imported} of ${r.seen} jobs came in.` };
  } catch (e) {
    return { done: `Board added, but the first sync failed: ${e instanceof Error ? e.message : "unknown error"}` };
  }
}

export async function syncSourceNow(id: string): Promise<Result & { line?: string }> {
  const { user } = await requireAdmin();
  const { data: src } = await createAdmin().from("job_sources").select("*").eq("id", id).single();
  if (!src) return { ok: false, message: "Board not found." };
  try {
    const r = await syncSource(src, { openNew: 40 }); // a person is waiting: the hourly run opens the rest
    await audit(user.id, "board.sync", { table: "job_sources", id }, { ...r });
    revalidatePath("/admin/sources");
    return { ok: true, line: `${r.imported} of ${r.seen} jobs: ${r.added} new, ${r.closed} closed` };
  } catch (e) {
    revalidatePath("/admin/sources");
    return { ok: false, message: e instanceof Error ? e.message : "The sync failed." };
  }
}

export async function setSourceActive(id: string, active: boolean): Promise<Result> {
  const { user } = await requireAdmin();
  const { error } = await createAdmin().from("job_sources").update({ active }).eq("id", id);
  if (error) return { ok: false, message: error.message };
  await audit(user.id, active ? "board.resume" : "board.pause", { table: "job_sources", id });
  return done(["/admin/sources"]);
}

// Removes a board. Its live jobs close; their pages stay, marked closed.
export async function deleteSource(id: string): Promise<Result> {
  const { user } = await requireAdmin();
  const db = createAdmin();
  // Discovery won't add it back.
  await db.from("board_candidates").update({ skip: true }).eq("source_id", id);
  const { error: e1 } = await db.from("jobs").update({ status: "closed" }).eq("source_id", id).eq("status", "published");
  if (e1) return { ok: false, message: e1.message };
  const { error } = await db.from("job_sources").delete().eq("id", id);
  if (error) return { ok: false, message: error.message };
  await audit(user.id, "board.delete", { table: "job_sources", id });
  return done(["/admin/sources", "/jobs"]);
}

// Adds a company name to the list discovery checks every week.
export async function lookForCompany(name: string): Promise<Result> {
  const { user } = await requireAdmin();
  const clean = name.trim();
  const slug = slugify(clean).replace(/-/g, "");
  if (!clean || !slug) return { ok: false, message: "Type a company name." };
  const { error } = await createAdmin().from("board_candidates").upsert({ slug, name: clean.slice(0, 120), checked_at: null, skip: false }, { onConflict: "slug" });
  if (error) return { ok: false, message: error.message };
  await audit(user.id, "board.look_for", { table: "board_candidates", id: null }, { name: clean, slug });
  return done(["/admin/sources"]);
}

// ---------- Taking a job or a name out (072_api_launch.sql) ----------

const gone = (message?: string): Result => {
  updateTag("posts"); // search results and the sentences shown on the home and company pages
  return { ...done(["/admin/removals", "/jobs"]), message };
};
const many = (n: number, one: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : `${one}s`}`;

export async function removeJob(id: string, note: string): Promise<Result> {
  const { user } = await requireAdmin();
  const { data: count, error } = await createAdmin().rpc("remove_job", { p_job: id, p_note: note, p_admin: user.id });
  if (error) return { ok: false, message: error.message };
  await audit(user.id, "job.remove", { table: "jobs", id }, { note: note.trim(), copies: count });
  return gone(count > 1 ? `Taken out, with ${many(count - 1, "copy").replace("copys", "copies")} of the same post` : undefined);
}

export async function putBackJob(id: string): Promise<Result> {
  const { user } = await requireAdmin();
  const { error } = await createAdmin().rpc("put_back_job", { p_job: id });
  if (error) return { ok: false, message: error.message };
  await audit(user.id, "job.put_back", { table: "jobs", id });
  return gone();
}

// Takes the name out of the company's posts, then asks API customers who have one of them to get it again. The email
// lists the jobs and leaves the name out. The audit log does too: the person asked us to stop spreading it.
export async function hideName(orgId: string, name: string, note: string): Promise<Result> {
  const { user } = await requireAdmin();
  const db = createAdmin();
  const { data, error } = await db.rpc("hide_name", { p_org: orgId, p_name: name, p_slug: slugify(name), p_note: note, p_admin: user.id }).single();
  if (error) return { ok: false, message: error.message };
  await audit(user.id, "name.hide", { table: "orgs", id: orgId }, { jobs: data.jobs.length });
  const said = [data.jobs.length ? `Taken out of ${many(data.jobs.length, "post")}` : "No saved post has it. It'll be taken out of new ones"];
  if (data.in_address) said.push(`The web address of ${many(data.in_address, "post")} still has it, so take ${data.in_address === 1 ? "that job" : "those jobs"} out too`);
  try {
    const { data: copies, error: noCopies } = data.jobs.length ? await db.rpc("data_copies", { p_jobs: data.jobs }) : { data: [], error: null };
    if (noCopies) throw noCopies;
    const known = (copies ?? []).filter((c) => c.email);
    for (const c of known) await queueEmail({ to: c.email, userId: c.owner_id, kind: "api_update_copies", email: updateCopies({ account: c.account_name, jobs: c.jobs }) });
    if (known.length) said.push(`We've emailed ${many(known.length, "API customer")} to update their copy`);
  } catch (e) {
    console.error("telling customers about a name", e);
    said.push("API customers who have a copy weren't told, so write to them yourself");
  }
  return gone(`${said.join(". ")}.`);
}

export async function showName(id: string): Promise<Result> {
  const { user } = await requireAdmin();
  const { error } = await createAdmin().rpc("show_name", { p_id: id });
  if (error) return { ok: false, message: error.message };
  await audit(user.id, "name.show", { table: "hidden_names", id });
  return gone();
}

// ---------- Jobs API (docs/m16-jobs-api.md) ----------

export async function giveDataCredits(accountId: string, typed: string): Promise<Result> {
  const { user } = await requireAdmin();
  const amount = Number(typed.replace(/[,\s]/g, ""));
  if (!Number.isInteger(amount) || amount < 1 || amount > 200_000) return { ok: false, message: "Give between 1 and 200,000 credits." };
  const { error } = await createAdmin().rpc("grant_data_credits", { p_account: accountId, p_amount: amount, p_months: 12, p_admin: user.id });
  if (error) return { ok: false, message: error.message };
  await audit(user.id, "data.credits", { table: "data_accounts", id: accountId }, { amount });
  return done(["/admin/data"]);
}

// For Ocelot's own products: no credits and no daily limit (078_unlimited_accounts.sql).
export async function setDataUnlimited(accountId: string, unlimited: boolean): Promise<Result> {
  // Asked as the person, so the database checks that it's Ocelot's owner. It writes the audit log too.
  const { supabase } = await requireAdmin();
  const { error } = await supabase.rpc("set_data_unlimited", { p_account: accountId, p_on: unlimited });
  if (error) return { ok: false, message: error.message };
  return done(["/admin/data"]);
}

// With a reason: suspends. Without: lifts it.
export async function suspendDataAccount(accountId: string, reason: string | null): Promise<Result> {
  const { user } = await requireAdmin();
  if (reason !== null && !reason.trim()) return { ok: false, message: "Give a reason." };
  const { error } = await createAdmin().from("data_accounts")
    .update({ suspended_at: reason ? new Date().toISOString() : null, suspended_reason: reason?.trim() ?? null }).eq("id", accountId);
  if (error) return { ok: false, message: error.message };
  await audit(user.id, reason ? "data.suspend" : "data.unsuspend", { table: "data_accounts", id: accountId }, reason ? { reason: reason.trim() } : {});
  return done(["/admin/data"]);
}

// Lets someone make an account before the API opens, and writes to them. Asking again sends the email again.
export async function inviteToApi(typed: string): Promise<Result> {
  const { user } = await requireAdmin();
  const email = typed.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: "That doesn't look like an email address." };
  const { error } = await createAdmin().from("data_invites").upsert({ email, created_by: user.id }, { onConflict: "email" });
  if (error) return { ok: false, message: error.message };
  await queueEmail({ to: email, kind: "data_invite", email: dataInvite({ url: `${SITE_URL}/data/account` }) });
  await audit(user.id, "data.invite", { table: "data_invites", id: null }, { email });
  return done(["/admin/data"]);
}

export async function uninviteFromApi(email: string): Promise<Result> {
  const { user } = await requireAdmin();
  const { error } = await createAdmin().from("data_invites").delete().eq("email", email);
  if (error) return { ok: false, message: error.message };
  await audit(user.id, "data.uninvite", { table: "data_invites", id: null }, { email });
  return done(["/admin/data"]);
}

// Whether the API sends job descriptions, for everyone at once.
export async function setApiTexts(on: boolean): Promise<Result> {
  const { user } = await requireAdmin();
  const { error } = await createAdmin().from("app_settings").update({ data_texts: on }).eq("id", true);
  if (error) return { ok: false, message: error.message };
  await audit(user.id, on ? "data.texts_on" : "data.texts_off", { table: "app_settings", id: null });
  return done(["/admin/data"]);
}

// A company asked for its jobs to be left out of the API. They stay on the website.
export async function hideFromApi(orgId: string, note: string): Promise<Result> {
  const { user } = await requireAdmin();
  const clean = note.trim().slice(0, 500);
  if (!clean) return { ok: false, message: "Say who asked." };
  const { error } = await createAdmin().from("data_hidden_orgs").upsert({ org_id: orgId, note: clean, created_by: user.id });
  if (error) return { ok: false, message: error.message };
  await audit(user.id, "company.api_hide", { table: "orgs", id: orgId }, { note: clean });
  return done([`/admin/companies/${orgId}`, "/admin/data"]);
}

export async function showInApi(orgId: string): Promise<Result> {
  const { user } = await requireAdmin();
  const { error } = await createAdmin().from("data_hidden_orgs").delete().eq("org_id", orgId);
  if (error) return { ok: false, message: error.message };
  await audit(user.id, "company.api_show", { table: "orgs", id: orgId });
  return done([`/admin/companies/${orgId}`, "/admin/data"]);
}
