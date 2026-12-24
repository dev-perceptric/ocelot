// The OpenAPI file at /docs/api/openapi.json: the same calls, filters and fields as the docs, in the format that Postman, code
// generators and AI assistants read. tests/e2e/docs.cjs checks real answers against it.
import { API, CALLS, COMPANY_FIELDS, DOCS, ERRORS, errorsOf, HEADERS, JOB_FIELDS, type Field, type Filter, type Kind } from "./spec.ts";

type Json = Record<string, unknown>;
const TYPES: Record<Exclude<Kind, "object">, Json> = {
  text: { type: "string" }, "whole number": { type: "integer" }, number: { type: "number" }, "true or false": { type: "boolean" },
  date: { type: "string", format: "date" }, time: { type: "string", format: "date-time" }, id: { type: "string", format: "uuid" }, link: { type: "string", format: "uri" },
};
// Answers can get new fields later, so nothing here says "and no others".
const objectOf = (fields: Field[]): Json => ({ type: "object", required: fields.map((f) => f.name), properties: Object.fromEntries(fields.map((f) => [f.name, field(f)])) });
function field(f: Field): Json {
  const named = f.of === JOB_FIELDS ? "Job" : f.of === COMPANY_FIELDS ? "Company" : null;
  if (named && !f.list) return { description: f.what, $ref: `#/components/schemas/${named}` };
  const one: Json = named ? { $ref: `#/components/schemas/${named}` } : f.kind === "object" ? objectOf(f.of ?? []) : { ...TYPES[f.kind], ...(f.words ? { enum: [...f.words, ...(f.empty && !f.list ? [null] : [])] } : {}) };
  if (f.list) return { type: "array", description: f.what, items: one };
  return { ...one, ...(f.empty ? { type: [one.type, "null"] } : {}), description: f.what };
}
// A time filter also takes a day on its own, so its format isn't stated.
const filter = (f: Filter): Json => {
  const one: Json = f.kind === "time" ? { type: "string" } : { ...TYPES[f.kind as Exclude<Kind, "object">], ...(f.words ? { enum: f.words } : {}) };
  const size = f.name === "limit" ? { minimum: 1, maximum: 100, default: 25 } : f.name === "words" ? { maxLength: 100 } : {};
  return { ...(f.list ? { type: "array", minItems: 1, items: one } : { ...one, ...size }), description: f.what, examples: [f.example] };
};

export function openapi(): Json {
  const headers = Object.fromEntries(HEADERS.map(([name, what]) => [name, { description: what, schema: { type: "integer" } }]));
  const usual = Object.fromEntries(Object.entries(headers).filter(([k]) => k !== "Retry-After"));
  const paths: Record<string, Json> = {};
  for (const c of CALLS) {
    const problems = errorsOf(c), codes = [...new Set(problems.map((p) => p.status))].sort();
    (paths[c.path] ??= {})[c.method.toLowerCase()] = {
      operationId: c.id, summary: c.name, description: `${c.what} Cost: ${c.cost[0].toLowerCase()}${c.cost.slice(1)}.`,
      tags: [c.path.startsWith("/jobs") ? "Jobs" : c.path.startsWith("/companies") ? "Companies" : "Lists and account"], externalDocs: { url: `${DOCS}/${c.page}` },
      ...(c.path.includes("{id}") ? { parameters: [{ name: "id", in: "path", required: true, schema: TYPES.id, description: c.path.startsWith("/jobs") ? "The job's id." : "The company's id." }] } : {}),
      ...(c.asks ? { parameters: [{ name: c.asks.name, in: "query", required: true, description: c.asks.what, schema: { type: "string", minLength: 2, maxLength: 100 }, example: c.asks.example }] } : {}),
      ...(c.takes ? { requestBody: { required: true, content: { "application/json": {
        schema: { type: "object", additionalProperties: false, ...(c.id === "checkJobs" ? { required: ["ids"] } : c.id === "matchCompanies" ? { required: ["websites"] } : {}), properties: Object.fromEntries(c.takes.map((f) => [f.name, filter(f)])) }, example: c.send,
      } } } } : {}),
      responses: {
        200: { description: "It worked.", headers: usual, content: { "application/json": { schema: objectOf(c.gives), example: c.answer } } },
        ...Object.fromEntries(codes.map((status) => [status, {
          description: problems.filter((p) => p.status === status).map((p) => `${p.code}: ${p.when}`).join(" "), ...(status === 429 || status === 503 ? { headers } : {}),
          content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } },
        }])),
      },
    };
  }
  return {
    openapi: "3.1.0",
    info: { title: "Ocelot API", version: "1", description: `Live jobs from companies' own career pages, and what those jobs say about the companies behind them. The full docs are at ${DOCS}.`, termsOfService: "https://joinocelot.com/terms/api", contact: { name: "Ocelot", url: DOCS, email: "hello@joinocelot.com" } },
    servers: [{ url: API }], security: [{ key: [] }], externalDocs: { url: DOCS },
    tags: [{ name: "Jobs" }, { name: "Companies" }, { name: "Lists and account" }],
    paths,
    components: {
      securitySchemes: { key: { type: "http", scheme: "bearer", description: "Your key, which starts with ocelot_live_. Make one at https://joinocelot.com/data/account." } },
      schemas: {
        Job: objectOf(JOB_FIELDS), Company: objectOf(COMPANY_FIELDS),
        Error: { type: "object", required: ["error"], properties: { error: { type: "object", required: ["code", "message"], properties: {
          code: { type: "string", enum: ERRORS.map((e) => e.code), description: "A fixed word your code can check." }, message: { type: "string", description: "What went wrong and what to do, in plain words." }, docs: { type: "string", format: "uri", description: "Where the docs explain it." },
        } } } },
      },
    },
  };
}
