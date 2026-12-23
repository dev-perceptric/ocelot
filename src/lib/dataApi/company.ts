// A company the way the API sends it: what its job posts say about it, with a job and a sentence as proof. Customers
// build on these names, so fields can be added here and never renamed. No server imports, so tests can load it.

import { quoteFor } from "../home/signals.ts";
import { termOf, type Term, type TermKind } from "../terms.ts";
import { withoutContacts } from "./contacts.ts";
import { seconds } from "./shape.ts";

type Counted = { id: string; open_jobs: number }[];
export type FactTerm = { kind: TermKind; term: string; open_jobs: number; areas: string[]; first_seen: string; last_seen: string; job: { id: string; title: string; url: string | null; posted_at: string | null } | null };
// One row of api_company_facts (071_company_data.sql).
export type Facts = { id: string; name: string; slug: string; website: string | null; industry: string | null; open_jobs: number; areas: Counted; levels: Counted; countries: Counted; terms: FactTerm[] };

// The sentence that names it. Null when the post says it in a way that can't be cut out neatly.
export function sentence(term: Term, text: string): string | null {
  for (const w of term.words) {
    const q = quoteFor(text, w, 240);
    if (q) return withoutContacts(`${q.before}${q.match}${q.after}`);
  }
  return null;
}

// texts: the job posts to quote from, by job id. Terms whose post isn't there have no quote.
export function toCompany(f: Facts, texts: Map<string, string>, asked: (t: FactTerm) => boolean) {
  const of = (kind: TermKind) => f.terms.flatMap((t) => {
    const term = t.kind === kind ? termOf(kind, t.term) : null;
    if (!term) return [];
    const text = t.job && asked(t) ? texts.get(t.job.id) : undefined;
    return [{
      id: term.id, name: term.name, ...(kind === "signal" ? {} : { group: term.group }), open_jobs: t.open_jobs, areas: t.areas,
      first_seen_at: seconds(t.first_seen), last_seen_at: seconds(t.last_seen), job: t.job, quote: text ? sentence(term, text) : null,
    }];
  });
  return {
    id: f.id, name: f.name, website: f.website, industry: f.industry, ocelot_url: `https://joinocelot.com/companies/${f.slug}`,
    open_jobs: f.open_jobs, areas: f.areas, levels: f.levels, countries: f.countries,
    tools: of("tool"), topics: of("topic"), signals: of("signal"),
  };
}
