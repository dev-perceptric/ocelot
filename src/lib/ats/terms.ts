import "server-only";
import { createAdmin } from "@/lib/supabase/server";
import { dueTerms, TERMS } from "@/lib/terms";

// Looks for the tools, topics and signals of src/lib/terms.ts in every live job, each about once a day, and saves what
// it finds per company (071_company_data.sql). Part of each round of board work (rounds.ts), a few
// minutes at a time.
const BUDGET = 4 * 60_000;
export async function runTerms(): Promise<number> {
  const db = createAdmin();
  const started = Date.now();
  const { data: runs, error } = await db.rpc("term_runs");
  if (error) throw new Error(`terms: ${error.message}`);
  let done = 0, inARow = 0;
  for (const t of dueTerms(runs, started)) {
    if (Date.now() - started > BUDGET) break;
    const { error: failed } = await db.rpc("refresh_company_term", { p_kind: t.kind, p_term: t.id, p_words: t.words, p_not: t.not });
    if (!failed) { done++; inARow = 0; continue; }
    console.error(`terms: ${t.kind} ${t.id} failed`, failed.message);
    // One slow word is skipped until next hour. Five in a row means the database isn't well.
    if (++inARow === 5) break;
  }
  const listed = TERMS.map((t) => `${t.kind} ${t.id}`);
  if (runs.some((r) => !listed.includes(`${r.kind} ${r.term}`))) {
    const { error: kept } = await db.rpc("drop_company_terms", { p_keep: listed });
    if (kept) console.error("terms: old ones stayed", kept.message);
  }
  return done;
}
