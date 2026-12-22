// A job the way the jobs API sends it. Customers build on these names, so fields can be added here and never renamed.

import { placeName } from "../places.ts";
import { termsIn } from "../terms.ts";
import { withoutContacts } from "./contacts.ts";

export const JOB_COLUMNS = "id, title, description, status, posted_at, published_at, closed_at, workplace, office_places, office_regions, eligible_countries, " +
  "category, role, seniority, employment_type, salary_min, salary_max, salary_currency, salary_period, apply_url, source_url, org:orgs(id, name, website, industry)";

export type JobRow = {
  id: string; title: string; description: string; status: string; posted_at: string | null; published_at: string | null; closed_at: string | null;
  workplace: string | null; office_places: string[]; office_regions: string[]; eligible_countries: string[]; category: string | null; role: string | null;
  seniority: string | null; employment_type: string | null; salary_min: number | null; salary_max: number | null; salary_currency: string | null; salary_period: string | null;
  apply_url: string | null; source_url: string | null; org: { id: string; name: string; website: string | null; industry: string | null } | null;
};

export const seconds = (iso: string | null) => (iso ? new Date(iso).toISOString().replace(/\.\d+Z$/, "Z") : null);

// texts: false leaves the job text out for everyone (app_settings.data_texts).
export const toJob = (j: JobRow, texts: boolean) => ({
  id: j.id, title: j.title, status: j.status === "published" ? "open" : "closed",
  posted_at: j.posted_at, first_seen_at: seconds(j.published_at), closed_at: seconds(j.closed_at),
  company: j.org, workplace: j.workplace, places: j.office_places.map(placeName), regions: j.office_regions, countries: j.eligible_countries,
  area: j.category, role: j.role, level: j.seniority, type: j.employment_type,
  pay: j.salary_min === null && j.salary_max === null ? null : { min: j.salary_min, max: j.salary_max, currency: j.salary_currency, period: j.salary_period },
  // The tools and topics the job post names, by their ids in GET /v1/lists.
  ...termsIn(j.description),
  description: texts ? withoutContacts(j.description) : null, url: j.source_url, apply_url: j.apply_url,
});
