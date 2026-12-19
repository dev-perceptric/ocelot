import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { resumeText } from "@/lib/resumeText";
import { askClaude, savedResult, RESUME_CHECK_MODEL, type CheckDeps, type CheckResult } from "@/lib/resumeCheck";
import { createAdmin, type createClient } from "@/lib/supabase/server";

type Db = Awaited<ReturnType<typeof createClient>>;

// The feature is on only when the server has an API key. Without one, the button isn't shown.
export const resumeCheckOn = () => Boolean(process.env.ANTHROPIC_API_KEY);

const DAY_CHARS = "2026-12-19".length;
const MONTH_CHARS = "2026-12".length;
const startOfDay = () => `${new Date().toISOString().slice(0, DAY_CHARS)}T00:00:00.000Z`;
const startOfMonth = () => `${new Date().toISOString().slice(0, MONTH_CHARS)}-01T00:00:00.000Z`;

let client: Anthropic | null = null;
const claude = () => (client ??= new Anthropic());

export async function checkLimits() {
  const { data } = await createAdmin().from("app_settings").select("resume_check_daily_limit, resume_check_monthly_usd").maybeSingle();
  return { daily: data?.resume_check_daily_limit ?? 0, monthlyUsd: Number(data?.resume_check_monthly_usd ?? 0) };
}

// Checks this person ran since midnight UTC. Only call after checking who is asking.
export async function checksToday(userId: string) {
  const { count } = await createAdmin().from("resume_check_usage").select("id", { count: "exact", head: true })
    .eq("user_id", userId).gte("created_at", startOfDay());
  return count ?? 0;
}

// What résumé checks cost this month, everyone together, in US dollars.
export async function spentThisMonth() {
  const { data } = await createAdmin().rpc("resume_check_spend", { p_since: startOfMonth() });
  return Number(data ?? 0);
}

// The person's saved checks for a job, for the job's current text, by résumé. Read with their own access.
export async function savedChecks(supabase: Db, jobId: string, version: string): Promise<Record<string, CheckResult>> {
  const { data } = await supabase.from("resume_checks").select("document_id, result").eq("job_id", jobId).eq("job_version", version);
  return Object.fromEntries((data ?? []).flatMap((r) => {
    const result = savedResult(r.result);
    return result ? [[r.document_id, result]] : [];
  }));
}

// Everything runResumeCheck needs, for a person the server has already signed in (supabase acts as them).
// The résumé file is read with their own access, so only their résumés can be read. Its text goes to the model
// and is never stored.
export function checkDeps(supabase: Db, userId: string): CheckDeps {
  const admin = createAdmin();
  return {
    ready: resumeCheckOn(),
    limits: checkLimits,
    usedToday: checksToday,
    spentThisMonth,
    saved: async (documentId, jobId, version) => {
      const { data } = await supabase.from("resume_checks").select("result").eq("document_id", documentId).eq("job_id", jobId).eq("job_version", version).maybeSingle();
      return savedResult(data?.result);
    },
    readResume: async (documentId) => {
      const { data: doc } = await supabase.from("documents").select("storage_path, mime_type")
        .eq("id", documentId).eq("user_id", userId).is("deleted_at", null).maybeSingle();
      if (!doc) return null;
      const { data: file } = await supabase.storage.from("resumes").download(doc.storage_path);
      if (!file) return null;
      return resumeText(new Uint8Array(await file.arrayBuffer()), doc.mime_type);
    },
    ask: (resume, job) => askClaude(claude(), resume, job),
    reserve: async (uid) => {
      const { data, error } = await admin.from("resume_check_usage").insert({ user_id: uid }).select("id").single();
      if (error || !data) throw error ?? new Error("usage row not added");
      return String(data.id);
    },
    settle: async (id, usage, cost) => {
      if (!usage) {
        await admin.from("resume_check_usage").delete().eq("id", Number(id));
        return;
      }
      await admin.from("resume_check_usage").update({ input_tokens: usage.input_tokens, output_tokens: usage.output_tokens, cost_usd: cost }).eq("id", Number(id));
    },
    save: async (row) => {
      await admin.from("resume_checks").upsert({
        user_id: row.userId, document_id: row.documentId, job_id: row.jobId, job_version: row.version,
        score: row.result.score, result: row.result, model: RESUME_CHECK_MODEL,
      }, { onConflict: "document_id,job_id,job_version" });
    },
  };
}
