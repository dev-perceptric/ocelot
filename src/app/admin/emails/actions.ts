"use server";

import { revalidatePath } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin";
import { SITE_URL } from "@/lib/env";
import { samples } from "@/lib/email/samples";
import { queueEmail } from "@/lib/email/send";
import { termsChange } from "@/lib/email/templates";
import { createAdmin } from "@/lib/supabase/server";
import { EFFECTIVE_DAY, inTime, NOTICE_KIND, sendAt } from "@/lib/termsNotice";

// Sends a sample to the admin's own address through the real queue, worker and Resend.
export async function sendSample(kind: string): Promise<{ ok: boolean; message: string }> {
  const { user } = await requireAdmin();
  const sample = samples(SITE_URL).find((s) => s.kind === kind);
  if (!sample || !user.email) return { ok: false, message: "Unknown email." };
  await queueEmail({ to: user.email, userId: user.id, kind: `sample_${kind}`, email: { ...sample.email, subject: `[Sample] ${sample.email.subject}` } });
  return { ok: true, message: `Queued for ${user.email}. It sends within a minute.` };
}

// The notice about new terms, to everyone with an account who doesn't have it yet. If it stops halfway, pressing again
// reaches the rest, because the ones already on the queue aren't due any more (074_terms_notice.sql).
export async function sendTermsNotice(): Promise<{ ok: boolean; message: string }> {
  const { user } = await requireAdmin();
  const db = createAdmin(), now = new Date(), email = termsChange({ day: EFFECTIVE_DAY, siteUrl: SITE_URL });
  let queued = 0, failed = false;
  try {
    for (;;) {
      const { data, error } = await db.rpc("terms_notice_due", { p_kind: NOTICE_KIND });
      if (error) throw error;
      if (!data.length) break;
      if (!inTime(queued + data[0].total, now)) return { ok: false, message: "There isn't enough time to reach everyone before the change. Move the date first." };
      for (const p of data) {
        await queueEmail({ to: p.email, userId: p.user_id, kind: NOTICE_KIND, email, runAt: sendAt(queued, now) });
        queued++;
      }
    }
  } catch (e) {
    console.error("terms notice", e);
    failed = true;
  }
  if (queued) await audit(user.id, "terms.notice", { table: "jobs_queue", id: null }, { kind: NOTICE_KIND, people: queued });
  revalidatePath("/admin/emails");
  const said = `${queued.toLocaleString("en-US")} ${queued === 1 ? "email is" : "emails are"} on the way.`;
  return failed ? { ok: false, message: `${said} Something went wrong before the rest, so press the button again.` } : { ok: true, message: said };
}
