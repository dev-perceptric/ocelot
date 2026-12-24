// Everything the docs say about the API's calls, once: the pages at /docs/api, the OpenAPI file and the text version are all
// made from this (docs/m16-jobs-api.md, part 6). tests/apiDocs.test.ts fails when it and the API stop agreeing. The rest of
// the words are in content/api-docs/. No server imports, so tests can load it.

import { COMPANY_CREDITS, FREE_JOBS, REPEAT_DAYS } from "../dataPacks.ts";
import { LEVEL_WORDS, MAX_IDS, MAX_PAGE, TYPE_WORDS, WORKPLACE_WORDS } from "../dataApi/request.ts";
import type { Facts } from "../dataApi/company.ts";
import type { JobRow } from "../dataApi/shape.ts";

export const API = "https://api.joinocelot.com/v1";
export const DOCS = "https://joinocelot.com/docs/api";

// What a next value looks like: the example job's time and id (writeNext in dataApi/request.ts).
export const NEXT_TEXT = "WyIyMDI2LTEyLTE2VDA5OjEyOjAwLjUrMDA6MDAiLCI1ZjBjMmE5ZS04YjFkLTRjN2EtOWUzZi0yZDZiN2ExYzRlNTAiXQ";

// ---------- Fields ----------
export type Kind = "text" | "whole number" | "number" | "true or false" | "date" | "time" | "id" | "link" | "object";
// list: many of them. empty: it can be null. of: the parts of an object. words: the only values it can have.
export type Field = { name: string; kind: Kind; list?: true; empty?: true; what: string; of?: Field[]; words?: readonly string[] };

const CREDITS: Field = { name: "credits", kind: "object", what: "What this answer cost, and what's left.", of: [
  { name: "used", kind: "whole number", what: "Credits this answer used. It's 0 when you already had everything in it." },
  { name: "left", kind: "whole number", what: "Credits you have left." },
] };
const NEXT: Field = { name: "next", kind: "text", empty: true, what: "Send it back with the same filters to get the following page. It's null on the last one." };

export const JOB_FIELDS: Field[] = [
  { name: "id", kind: "id", what: "The job's id. It never changes, so use it to match a job with the copy you keep." },
  { name: "title", kind: "text", what: "The job title, as the employer wrote it." },
  { name: "status", kind: "text", words: ["open", "closed"], what: "Search only gives open jobs. You may see closed when you ask for one job by its id." },
  { name: "posted_at", kind: "date", empty: true, what: "The day the employer posted it. It's null when their job board doesn't say." },
  { name: "first_seen_at", kind: "time", empty: true, what: "When Ocelot first saw it." },
  { name: "closed_at", kind: "time", empty: true, what: "When Ocelot noticed that it had closed. It's null for open jobs, and for closed ones when we can't be sure of the day." },
  { name: "company", kind: "object", empty: true, what: "The company that's hiring.", of: [
    { name: "id", kind: "id", what: "The company's id. It works in GET /v1/companies/{id} and in the company filter." },
    { name: "name", kind: "text", what: "The company's name." },
    { name: "website", kind: "link", empty: true, what: "Its website, when we know it." },
    { name: "industry", kind: "text", empty: true, what: "Its industry, by id. Most companies don't have one yet." },
  ] },
  { name: "workplace", kind: "text", empty: true, words: WORKPLACE_WORDS, what: "Where people work." },
  { name: "places", kind: "text", list: true, what: "The offices, by city name. It's empty for remote jobs, and when the city isn't on our list." },
  { name: "regions", kind: "text", list: true, what: "US states and Canadian provinces, like US-TX or CA-ON." },
  { name: "countries", kind: "text", list: true, what: "Countries the job is open to, as two-letter codes. For an office job, that's where the office is." },
  { name: "area", kind: "text", empty: true, what: "The kind of work, such as sales or engineering." },
  { name: "role", kind: "text", empty: true, what: "A more exact kind of work. Only marketing, sales, customer success, engineering and design jobs have one." },
  { name: "level", kind: "text", empty: true, words: LEVEL_WORDS, what: "How senior the job is, when the title or the job board says so." },
  { name: "type", kind: "text", empty: true, words: TYPE_WORDS, what: "Full time, contract and so on." },
  { name: "pay", kind: "object", empty: true, what: "The pay the employer shows. It's null when they don't show any.", of: [
    { name: "min", kind: "number", empty: true, what: "The bottom of the range." },
    { name: "max", kind: "number", empty: true, what: "The top of the range." },
    { name: "currency", kind: "text", empty: true, what: "The currency's three-letter code, like USD." },
    { name: "period", kind: "text", empty: true, words: ["hour", "month", "year"], what: "What the pay is for." },
  ] },
  { name: "tools", kind: "text", list: true, what: "Tools this job post names, by id." },
  { name: "topics", kind: "text", list: true, what: "Topics this job post names, by id." },
  { name: "description", kind: "text", empty: true, what: "The job post as plain text, up to 10,000 characters. Lines in a list start with •. Email addresses and phone numbers are taken out." },
  { name: "url", kind: "link", empty: true, what: "The original post on the employer's career page." },
  { name: "apply_url", kind: "link", empty: true, what: "Where people apply." },
];

const COUNTED = (name: string, what: string): Field => ({ name, kind: "object", list: true, what, of: [
  { name: "id", kind: "text", what: "The id." }, { name: "open_jobs", kind: "whole number", what: "How many of the company's open jobs it covers." },
] });
const PROOF_FIELDS: Field[] = [
  { name: "id", kind: "id", what: "The job's id." }, { name: "title", kind: "text", what: "The job title." }, { name: "url", kind: "link", empty: true, what: "The original post." },
  { name: "posted_at", kind: "date", empty: true, what: "The day the employer posted it, when their job board says so." },
];
const TERM = (name: string, what: string, group: boolean): Field => ({ name, kind: "object", list: true, what, of: [
  { name: "id", kind: "text", what: "The id you use in filters." },
  { name: "name", kind: "text", what: "The name to show people." },
  ...(group ? [{ name: "group", kind: "text", what: "The kind of thing it is, such as Data or Security." } as Field] : []),
  { name: "open_jobs", kind: "whole number", what: "How many open jobs say it. When it's 0, no open job says it any more, and last_seen_at has the last day one did." },
  { name: "areas", kind: "text", list: true, what: "The kinds of work those jobs are in, which tells you the team." },
  { name: "first_seen_at", kind: "time", empty: true, what: "When Ocelot first saw a job that says it." },
  { name: "last_seen_at", kind: "time", empty: true, what: "The last time an open job said it. We check about once a day." },
  { name: "job", kind: "object", empty: true, what: "The newest job that says it, so you can check for yourself.", of: PROOF_FIELDS },
  { name: "quote", kind: "text", empty: true, what: "The sentence it was in. A company search shows it for the first 5 things you asked for, and GET /v1/companies/{id} shows it for all of them. Finding companies by website leaves it out. It's null when there's no clear sentence to show." },
] });
export const COMPANY_FIELDS: Field[] = [
  { name: "id", kind: "id", what: "The company's id. It never changes." },
  { name: "name", kind: "text", what: "The company's name." },
  { name: "website", kind: "link", empty: true, what: "Its website, when we know it." },
  { name: "industry", kind: "text", empty: true, what: "Its industry, by id. Most companies don't have one yet." },
  { name: "ocelot_url", kind: "link", what: "The company's page on Ocelot." },
  { name: "open_jobs", kind: "whole number", what: "How many jobs it has open now." },
  COUNTED("areas", "Open jobs by kind of work, the biggest first."),
  COUNTED("levels", "Open jobs by level."),
  COUNTED("countries", "Open jobs by country. A job that's open to 2 countries counts in both."),
  TERM("tools", "Tools its job posts name, the most mentioned first.", true),
  TERM("topics", "Projects and problems its job posts talk about.", true),
  TERM("signals", "Signs that the company may soon need help.", false),
];

// ---------- Filters ----------
export type Filter = { name: string; kind: Kind; list?: true; example: unknown; what: string; words?: readonly string[]; from?: string };
export const JOB_FILTERS: Filter[] = [
  { name: "words", kind: "text", example: "salesforce", what: "Words in the title, the job post or the company's name. Up to 100 characters." },
  { name: "countries", kind: "text", list: true, example: ["CA", "US"], from: "countries", what: "Open to people in any of these countries." },
  { name: "region", kind: "text", example: "US-TX", from: "regions", what: "One US state or Canadian province. It includes remote jobs that are open to the whole country." },
  { name: "city", kind: "text", example: "toronto", from: "cities", what: "Has an office in this city. Remote jobs are left out." },
  { name: "workplaces", kind: "text", list: true, example: ["remote"], words: WORKPLACE_WORDS, what: "Any of these ways of working." },
  { name: "areas", kind: "text", list: true, example: ["sales", "marketing"], from: "areas", what: "Any of these kinds of work." },
  { name: "role", kind: "text", example: "account_executive", from: "roles", what: "One exact kind of work." },
  { name: "levels", kind: "text", list: true, example: ["senior", "lead"], words: LEVEL_WORDS, what: "Any of these levels." },
  { name: "types", kind: "text", list: true, example: ["full_time"], words: TYPE_WORDS, what: "Any of these types of job." },
  { name: "industry", kind: "text", example: "software", from: "industries", what: "The company is in this industry. Most companies don't have one yet, so you'll miss some that fit." },
  { name: "company", kind: "id", example: "8c1f4b7e-3a52-4d0e-9b6d-5e2a7f913c08", what: "One company, by its id. Find a company gives you the id." },
  { name: "has_pay", kind: "true or false", example: true, what: "Send true for only the jobs that show pay. False is the same as leaving it out." },
  { name: "min_pay", kind: "whole number", example: 80000, what: "The top of the yearly pay is at least this much, in the job's own currency. Jobs that show hourly pay, monthly pay or no pay are left out." },
  { name: "no_agencies", kind: "true or false", example: true, what: "Send true to leave out jobs that a recruiting agency manages on Ocelot. Very few jobs in the API are marked that way today, so it won't change much yet." },
  { name: "posted_after", kind: "date", example: "2026-12-15", what: "The employer posted it on this day or later. Jobs with no posting date are left out." },
  { name: "first_seen_after", kind: "time", example: "2026-12-15T09:00:00Z", what: "Ocelot first saw it after this time. A date on its own means midnight UTC." },
  { name: "first_seen_before", kind: "time", example: "2026-12-20", what: "Ocelot first saw it before this time." },
];
export const COMPANY_FILTERS: Filter[] = [
  { name: "tools", kind: "text", list: true, example: ["salesforce", "hubspot"], from: "tools", what: "An open job names any of these tools. Up to 50." },
  { name: "all_tools", kind: "text", list: true, example: ["snowflake", "dbt"], from: "tools", what: "Its open jobs name every one of these tools. They can be in different jobs." },
  { name: "without_tools", kind: "text", list: true, example: ["hubspot"], from: "tools", what: "Hasn't named any of these since we started looking, in open jobs or closed ones." },
  { name: "topics", kind: "text", list: true, example: ["soc_2"], from: "topics", what: "An open job talks about any of these topics." },
  { name: "signals", kind: "text", list: true, example: ["first_hire"], from: "signals", what: "Shows any of these signals." },
  { name: "new_since", kind: "time", example: "2026-12-15", what: "One of the tools, topics or signals you asked for was first seen after this time. It needs tools, all_tools, topics or signals next to it." },
  { name: "min_open_jobs", kind: "whole number", example: 10, what: "Has at least this many open jobs in total." },
  { name: "max_open_jobs", kind: "whole number", example: 200, what: "Has at most this many open jobs in total." },
];
export const PAGE_FILTERS: Filter[] = [
  { name: "limit", kind: "whole number", example: 25, what: `How many you'd like, from 1 to ${MAX_PAGE}. You get 25 when you leave it out.` },
  { name: "next", kind: "text", example: NEXT_TEXT, what: "The next value from your last answer. Leave it out to start from the newest." },
];
export const IDS_FILTER: Filter = { name: "ids", kind: "id", list: true, example: ["5f0c2a9e-8b1d-4c7a-9e3f-2d6b7a1c4e50"], what: `The jobs to check, up to ${MAX_IDS.toLocaleString("en-US")}. You can only check jobs you've had from us.` };

export const SITES_FILTER: Filter = { name: "websites", kind: "text", list: true, example: ["example.com"], what: `The websites to look for, up to ${MAX_PAGE}. A whole address works too, and we only use the part like example.com.` };

// ---------- Errors ----------
// again: the same call can work later without a change.
export type Problem = { code: string; status: number; when: string; fix: string; again: boolean };
export const ERRORS: Problem[] = [
  { code: "bad_request", status: 400, when: "Something in the request isn't right, such as a misspelled filter.", fix: "The message says which part it is and what we expected. Nothing was charged.", again: false },
  { code: "no_key", status: 401, when: "The key is missing, or it doesn't look like an Ocelot key.", fix: "Check the header. It should be Authorization: Bearer, a space, and your key.", again: false },
  { code: "unknown_key", status: 401, when: "The key doesn't work. It may have been switched off.", fix: "Make a new key on your account page.", again: false },
  { code: "not_enough_credits", status: 402, when: "The page costs more than you have left. Nothing was sent and nothing was charged.", fix: "Ask for a smaller page. The message says how many you can afford.", again: false },
  { code: "suspended", status: 403, when: "The account is suspended.", fix: "Write to hello@joinocelot.com, and we'll sort it out together.", again: false },
  { code: "not_found", status: 404, when: "There's no such call, or we don't have that job or company, or can't share it.", fix: "Check the address and the id. If you keep a copy of the job, check its status to see if it was removed.", again: false },
  { code: "wrong_address", status: 404, when: "The call went to joinocelot.com.", fix: "Calls go to api.joinocelot.com.", again: false },
  { code: "wrong_method", status: 405, when: "The call needs GET and got POST, or the other way around.", fix: "The Allow header says which one to use.", again: false },
  { code: "too_big", status: 413, when: "The request has more than 100,000 characters in it.", fix: `Send up to ${MAX_IDS.toLocaleString("en-US")} ids at a time.`, again: false },
  { code: "too_fast", status: 429, when: "More calls in one second than your account allows.", fix: "Wait for the number of seconds in the Retry-After header.", again: true },
  { code: "too_many_at_once", status: 429, when: "4 of your searches are still running.", fix: "Wait for one to finish.", again: true },
  { code: "daily_limit", status: 429, when: "A free account made 500 calls today.", fix: "The count starts again at midnight UTC. Accounts with bought credits have no daily limit.", again: true },
  { code: "busy", status: 503, when: "Many people are searching at the same moment. Nothing was charged.", fix: "Wait for the number of seconds in Retry-After, then try again.", again: true },
  { code: "too_slow", status: 503, when: "The search took too long, so we stopped it. Nothing was charged.", fix: "Add a filter, such as a country or a date. The same search may be slow again.", again: false },
  { code: "try_again", status: 503, when: "Something went wrong on our side.", fix: "Wait a few seconds and try again. If the first try did go through, the same jobs are free the second time.", again: true },
];
const ALWAYS = ["no_key", "unknown_key", "suspended", "too_fast", "daily_limit", "try_again"];
const HEAVY = ["too_many_at_once", "busy", "too_slow"];

export const HEADERS: [string, string][] = [
  ["X-RateLimit-Limit", "How many calls you can make in a second."],
  ["X-RateLimit-Remaining", "How many of those you have left right now."],
  ["X-Daily-Limit", "How many calls you can make in a day. Accounts with bought credits don't get this one."],
  ["X-Daily-Remaining", "How many of those are left today."],
  ["Retry-After", "How many seconds to wait. It comes with every 429, and with a 503 when waiting helps."],
];

// ---------- Examples ----------
// A made-up company. The answers below are what the real code makes of these rows (tests/apiDocs.test.ts).
const JOB_ID = "5f0c2a9e-8b1d-4c7a-9e3f-2d6b7a1c4e50", ORG_ID = "8c1f4b7e-3a52-4d0e-9b6d-5e2a7f913c08";
export const JOB_ROW: JobRow = {
  id: JOB_ID, title: "Salesforce Administrator", status: "published", posted_at: "2026-12-14", published_at: "2026-12-16T09:12:00.5+00:00", closed_at: null,
  description: "You'll keep our Salesforce tidy and help the sales team get more out of it.\n\nWhat you'll do\n• Build reports in Salesforce and Tableau\n• Help us get ready for our first SOC 2 audit\n\nQuestions? Write to jobs@example.com.",
  workplace: "hybrid", office_places: ["toronto"], office_regions: ["CA-ON"], eligible_countries: ["CA"], category: "sales", role: "sales_ops", seniority: "mid", employment_type: "full_time",
  salary_min: 80000, salary_max: 95000, salary_currency: "CAD", salary_period: "year", apply_url: "https://careers.example.com/jobs/1042/apply", source_url: "https://careers.example.com/jobs/1042",
  org: { id: ORG_ID, name: "Example Co.", website: "https://example.com", industry: "software" },
};
export const EXAMPLE_JOB = {
  id: JOB_ID, title: "Salesforce Administrator", status: "open", posted_at: "2026-12-14", first_seen_at: "2026-12-16T09:12:00Z", closed_at: null,
  company: { id: ORG_ID, name: "Example Co.", website: "https://example.com", industry: "software" },
  workplace: "hybrid", places: ["Toronto"], regions: ["CA-ON"], countries: ["CA"], area: "sales", role: "sales_ops", level: "mid", type: "full_time",
  pay: { min: 80000, max: 95000, currency: "CAD", period: "year" }, tools: ["salesforce", "tableau"], topics: ["soc_2"],
  description: "You'll keep our Salesforce tidy and help the sales team get more out of it.\n\nWhat you'll do\n• Build reports in Salesforce and Tableau\n• Help us get ready for our first SOC 2 audit\n\nQuestions? Write to [email removed].",
  url: "https://careers.example.com/jobs/1042", apply_url: "https://careers.example.com/jobs/1042/apply",
};
const PROOF = { id: JOB_ID, title: JOB_ROW.title, url: JOB_ROW.source_url, posted_at: JOB_ROW.posted_at };
export const COMPANY_FACTS: Facts = {
  id: ORG_ID, name: "Example Co.", slug: "example-co", website: "https://example.com", industry: "software", open_jobs: 42,
  areas: [{ id: "engineering", open_jobs: 30 }, { id: "sales", open_jobs: 12 }], levels: [{ id: "mid", open_jobs: 25 }, { id: "senior", open_jobs: 17 }], countries: [{ id: "CA", open_jobs: 36 }, { id: "US", open_jobs: 6 }],
  terms: [
    { kind: "tool", term: "salesforce", open_jobs: 9, areas: ["sales"], first_seen: "2026-12-02T09:12:00+00:00", last_seen: "2026-12-22T10:00:00+00:00", job: PROOF },
    { kind: "topic", term: "soc_2", open_jobs: 2, areas: ["engineering", "sales"], first_seen: "2026-12-16T09:12:00+00:00", last_seen: "2026-12-22T10:00:00+00:00", job: PROOF },
    { kind: "signal", term: "growing_team", open_jobs: 42, areas: ["engineering", "sales"], first_seen: "2026-11-24T08:00:00+00:00", last_seen: "2026-12-22T10:00:00+00:00", job: PROOF },
  ],
};
const seen = { last_seen_at: "2026-12-22T10:00:00Z", job: PROOF };
export const EXAMPLE_COMPANY = {
  id: ORG_ID, name: "Example Co.", website: "https://example.com", industry: "software", ocelot_url: "https://joinocelot.com/companies/example-co", open_jobs: 42,
  areas: COMPANY_FACTS.areas, levels: COMPANY_FACTS.levels, countries: COMPANY_FACTS.countries,
  tools: [{ id: "salesforce", name: "Salesforce", group: "Sales and marketing", open_jobs: 9, areas: ["sales"], first_seen_at: "2026-12-02T09:12:00Z", ...seen, quote: "You'll keep our Salesforce tidy and help the sales team get more out of it." }],
  topics: [{ id: "soc_2", name: "SOC 2", group: "Rules and standards", open_jobs: 2, areas: ["engineering", "sales"], first_seen_at: "2026-12-16T09:12:00Z", ...seen, quote: null as string | null }],
  signals: [{ id: "growing_team", name: "Growing team", open_jobs: 42, areas: ["engineering", "sales"], first_seen_at: "2026-11-24T08:00:00Z", ...seen, quote: null as string | null }],
};

// ---------- Calls ----------
export type Call = {
  id: string; page: string; method: "GET" | "POST"; path: string; name: string; cost: string; what: string;
  takes?: Filter[]; send?: Record<string, unknown>; asks?: Filter; // takes: the JSON body. asks: what goes in the address after ?
  gives: Field[]; answer: unknown; errors: string[];
};
const PICK = (name: string, what: string, more?: [string, string]): Field => ({ name, kind: "object", list: true, what, of: [
  { name: "id", kind: "text", what: "The id you use in filters." }, { name: "name", kind: "text", what: "The name to show people." }, ...(more ? [{ name: more[0], kind: "text", what: more[1] } as Field] : []),
] });
const PER_JOB = "1 credit for each new job", PER_COMPANY = `${COMPANY_CREDITS} credits for each new company`;
export const CALLS: Call[] = [
  {
    id: "searchJobs", page: "search-jobs", method: "POST", path: "/jobs/search", name: "Search jobs", cost: PER_JOB,
    what: `Gives you open jobs that fit your filters, newest first, up to ${MAX_PAGE} at a time.`,
    takes: [...JOB_FILTERS, ...PAGE_FILTERS], send: { words: "salesforce", countries: ["CA"], limit: 5 },
    gives: [{ name: "jobs", kind: "object", list: true, what: "The jobs, newest first.", of: JOB_FIELDS }, NEXT, CREDITS],
    answer: { jobs: [EXAMPLE_JOB], next: NEXT_TEXT, credits: { used: 5, left: 245 } }, errors: ["bad_request", "not_enough_credits", ...HEAVY],
  },
  {
    id: "countJobs", page: "count-jobs", method: "POST", path: "/jobs/count", name: "Count jobs", cost: "Free",
    what: "Tells you how many open jobs fit your filters, so you know what a search would cost.",
    takes: JOB_FILTERS, send: { words: "salesforce", countries: ["CA"] },
    gives: [{ name: "count", kind: "whole number", what: "How many open jobs fit." }], answer: { count: 412 }, errors: ["bad_request", ...HEAVY],
  },
  {
    id: "getJob", page: "get-job", method: "GET", path: "/jobs/{id}", name: "Get one job", cost: PER_JOB,
    what: "Gives you one job by its id, open or closed.",
    gives: [{ name: "job", kind: "object", what: "The job.", of: JOB_FIELDS }, CREDITS], answer: { job: EXAMPLE_JOB, credits: { used: 0, left: 245 } }, errors: ["bad_request", "not_enough_credits", "not_found"],
  },
  {
    id: "checkJobs", page: "job-status", method: "POST", path: "/jobs/status", name: "Check job status", cost: "Free",
    what: `Tells you which of your jobs are still open. You can check up to ${MAX_IDS.toLocaleString("en-US")} in one call.`,
    takes: [IDS_FILTER], send: { ids: [JOB_ID, "b2d7e6f4-19c3-4a85-8f0b-6c4e1d92a737"] },
    gives: [
      { name: "jobs", kind: "object", list: true, what: "One line for each job you've had from us.", of: [
        { name: "id", kind: "id", what: "The job's id." },
        { name: "status", kind: "text", words: ["open", "closed", "removed"], what: "Removed means we can't show the job any more, so please take it down." },
        { name: "closed_at", kind: "time", empty: true, what: "When Ocelot noticed that it had closed." },
      ] },
      { name: "unknown", kind: "id", list: true, what: "Ids you sent that your account never got from us." },
    ],
    answer: { jobs: [{ id: JOB_ID, status: "open", closed_at: null }, { id: "b2d7e6f4-19c3-4a85-8f0b-6c4e1d92a737", status: "closed", closed_at: "2026-12-20T14:05:00Z" }], unknown: [] }, errors: ["bad_request", "too_big"],
  },
  {
    id: "searchCompanies", page: "search-companies", method: "POST", path: "/companies/search", name: "Search companies", cost: PER_COMPANY,
    what: `Finds companies by the tools they name, what they're working on and who they're hiring, up to ${MAX_PAGE} at a time.`,
    takes: [...COMPANY_FILTERS, ...JOB_FILTERS.filter((f) => f.name !== "company"), ...PAGE_FILTERS], send: { tools: ["salesforce"], countries: ["CA"], areas: ["sales"], limit: 5 },
    gives: [{ name: "companies", kind: "object", list: true, what: "The companies. The one with the newest job that fits comes first.", of: [...COMPANY_FIELDS, { name: "matching_jobs", kind: "whole number", what: "How many of its open jobs fit your job filters." }, { name: "matching_job", kind: "object", empty: true, what: "The newest of those jobs.", of: PROOF_FIELDS }] }, NEXT, CREDITS],
    answer: { companies: [{ ...EXAMPLE_COMPANY, matching_jobs: 7, matching_job: PROOF }], next: NEXT_TEXT, credits: { used: 15, left: 230 } }, errors: ["bad_request", "not_enough_credits", ...HEAVY],
  },
  {
    id: "countCompanies", page: "count-companies", method: "POST", path: "/companies/count", name: "Count companies", cost: "Free",
    what: "Tells you how many companies fit your filters.",
    takes: [...COMPANY_FILTERS, ...JOB_FILTERS.filter((f) => f.name !== "company")], send: { tools: ["salesforce"], countries: ["CA"], areas: ["sales"] },
    gives: [{ name: "count", kind: "whole number", what: "How many companies fit." }], answer: { count: 96 }, errors: ["bad_request", ...HEAVY],
  },
  {
    id: "matchCompanies", page: "companies-by-website", method: "POST", path: "/companies/by-website", name: "Find companies by website", cost: PER_COMPANY,
    what: `Finds companies by their website, up to ${MAX_PAGE} at a time. You only pay for the ones we have.`,
    takes: [SITES_FILTER], send: { websites: ["example.com", "another.example"] },
    gives: [
      { name: "companies", kind: "object", list: true, what: "The companies we found, one for each website.", of: [...COMPANY_FIELDS, { name: "matched_website", kind: "text", what: "The website from your list that it belongs to, written like example.com." }] },
      { name: "unknown", kind: "text", list: true, what: "Websites from your list that we couldn't match to a company with open jobs." }, CREDITS,
    ],
    answer: { companies: [{ ...EXAMPLE_COMPANY, tools: [{ ...EXAMPLE_COMPANY.tools[0], quote: null }], matched_website: "example.com" }], unknown: ["another.example"], credits: { used: 3, left: 227 } }, errors: ["bad_request", "too_big", "not_enough_credits", ...HEAVY],
  },
  {
    id: "getCompany", page: "get-company", method: "GET", path: "/companies/{id}", name: "Get one company", cost: PER_COMPANY,
    what: "Gives you one company by its id, with the sentence behind each tool and topic.",
    gives: [{ name: "company", kind: "object", what: "The company.", of: COMPANY_FIELDS }, CREDITS],
    answer: { company: { ...EXAMPLE_COMPANY, topics: [{ ...EXAMPLE_COMPANY.topics[0], quote: "Help us get ready for our first SOC 2 audit" }] }, credits: { used: 0, left: 230 } }, errors: ["bad_request", "not_enough_credits", "not_found", ...HEAVY],
  },
  {
    id: "findCompany", page: "find-company", method: "GET", path: "/companies", name: "Find a company by name", cost: "Free",
    what: "Finds companies with open jobs by their name, so you can get the id. You'll see up to 20.",
    asks: { name: "q", kind: "text", example: "example", what: "Part of the company's name, 2 to 100 characters." },
    gives: [{ name: "companies", kind: "object", list: true, what: "Exact names first, then names that start with your text.", of: [
      { name: "id", kind: "id", what: "The company's id." }, { name: "name", kind: "text", what: "The company's name." }, { name: "website", kind: "link", empty: true, what: "Its website, when we know it." },
      { name: "industry", kind: "text", empty: true, what: "Its industry, by id." }, { name: "open_jobs", kind: "whole number", what: "How many jobs it has open now." },
    ] }],
    answer: { companies: [{ id: ORG_ID, name: "Example Co.", website: "https://example.com", industry: "software", open_jobs: 42 }] }, errors: ["bad_request", ...HEAVY],
  },
  {
    id: "getLists", page: "lists", method: "GET", path: "/lists", name: "Get the lists", cost: "Free",
    what: "Gives you every word the filters accept, such as countries, roles and tools.",
    gives: [
      PICK("countries", "Countries, by two-letter code."), PICK("cities", "Cities.", ["country", "The country it's in."]), PICK("regions", "US states and Canadian provinces."), PICK("areas", "Kinds of work."),
      PICK("roles", "More exact kinds of work.", ["area", "The area it belongs to."]), PICK("industries", "Industries."),
      { name: "workplaces", kind: "text", list: true, what: "Ways of working." }, { name: "levels", kind: "text", list: true, what: "Levels." }, { name: "types", kind: "text", list: true, what: "Types of job." },
      PICK("tools", "Tools we look for in job posts.", ["group", "The kind of thing it is."]), PICK("topics", "Topics we look for.", ["group", "The kind of thing it is."]),
      PICK("signals", "Signs that a company may soon need help.", ["means", "What has to be true for a company to have it."]),
    ],
    answer: {
      countries: [{ id: "CA", name: "Canada" }], cities: [{ id: "toronto", name: "Toronto", country: "CA" }], regions: [{ id: "CA-ON", name: "Ontario" }], areas: [{ id: "sales", name: "Sales" }], roles: [{ id: "sales_ops", name: "Sales operations", area: "sales" }],
      industries: [{ id: "software", name: "Software and SaaS" }], workplaces: WORKPLACE_WORDS, levels: LEVEL_WORDS, types: TYPE_WORDS, tools: [{ id: "salesforce", name: "Salesforce", group: "Sales and marketing" }], topics: [{ id: "soc_2", name: "SOC 2", group: "Rules and standards" }],
      signals: [{ id: "growing_team", name: "Growing team", means: "10 or more open jobs in one kind of work" }],
    }, errors: [],
  },
  {
    id: "getCredits", page: "get-credits", method: "GET", path: "/credits", name: "Get your credits", cost: "Free",
    what: "Tells you how many credits you have, when they end, and what you used each day.",
    gives: [
      { name: "left", kind: "whole number", what: "Credits you have left." },
      { name: "ending", kind: "object", list: true, what: "Those credits by the day they end, soonest first. We use them in this order.", of: [
        { name: "kind", kind: "text", words: ["free", "bought", "gift"], what: "Where they came from. A gift is from us." }, { name: "left", kind: "whole number", what: "How many are left of these." }, { name: "ends_at", kind: "time", what: "When they end." },
      ] },
      { name: "days", kind: "object", list: true, what: "Your last 31 days with a call, newest first. Days are counted in UTC.", of: [
        { name: "day", kind: "date", what: "The day." }, { name: "calls", kind: "whole number", what: "Calls you made." }, { name: "jobs", kind: "whole number", what: "Jobs you got, with the free repeats." },
        { name: "companies", kind: "whole number", what: "Companies you got, with the free repeats." }, { name: "credits", kind: "whole number", what: "Credits you used." },
      ] },
    ],
    answer: { left: 2230, ending: [{ kind: "free", left: 230, ends_at: "2027-01-01T00:00:00Z" }, { kind: "bought", left: 2000, ends_at: "2027-12-22T10:00:00Z" }], days: [{ day: "2026-12-22", calls: 9, jobs: 5, companies: 5, credits: 20 }] }, errors: [],
  },
];
export const callOn = (page: string) => CALLS.find((c) => c.page === page) ?? null;
export const errorsOf = (c: Call) => ERRORS.filter((e) => ALWAYS.includes(e.code) || c.errors.includes(e.code));
export { COMPANY_CREDITS, FREE_JOBS, REPEAT_DAYS };
