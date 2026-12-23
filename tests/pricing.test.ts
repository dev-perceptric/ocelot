import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { COMPANY_CREDITS, DATA_PACKS, FREE_JOBS, perThousand, REPEAT_DAYS } from "../src/lib/dataPacks.ts";

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");

// The pricing page shows what the plan agreed on, so a price never changes in one place only.
test("the API's packs are the ones in the plan", () => {
  const rows = [...read("docs/m16-jobs-api.md").matchAll(/^\| ([\d,]+) \| \$(\d+) \| (\$[\d.]+) \|/gm)].map(([, credits, price, each]) => [Number(credits.replaceAll(",", "")), Number(price) * 100, each]);
  assert.equal(rows.length, 4);
  assert.deepEqual(DATA_PACKS.map((p) => [p.credits, p.cents, perThousand(p)]), rows);
});

test("a bigger pack always costs less per job", () => {
  for (let i = 1; i < DATA_PACKS.length; i++) assert.ok(DATA_PACKS[i].cents / DATA_PACKS[i].credits < DATA_PACKS[i - 1].cents / DATA_PACKS[i - 1].credits);
});

test("the free jobs and the free repeats match the database", () => {
  const sql = read("supabase/migrations/068_data_accounts.sql");
  assert.ok(sql.includes(`select p_account, 'free', m, ${FREE_JOBS}, (m + interval '1 month')`));
  assert.ok(sql.includes(`d.taken_at > now() - interval '${REPEAT_DAYS} days'`));
});

test("a company costs the same on the pricing page, in the plan and in the database", () => {
  const sql = read("supabase/migrations/071_company_data.sql");
  assert.ok(sql.includes(`v_need := ${COMPANY_CREDITS} * cardinality(v_new)`));
  assert.ok(sql.includes(`interval '${REPEAT_DAYS} days'`));
  assert.ok(read("docs/m16-jobs-api.md").includes(`| ${COMPANY_CREDITS} per company |`));
});

test("prices are on /pricing, and posting a job has its own page", () => {
  assert.ok(existsSync(new URL("../src/app/(site)/post-a-job/page.tsx", import.meta.url)));
  assert.ok(read("src/app/(site)/for-employers/page.tsx").includes('"/post-a-job"'));
  const menu = read("src/components/SiteMenu.tsx");
  assert.ok(menu.includes('href: "/pricing"') && menu.includes('href: "/post-a-job"'), "the Pricing menu opens to the API and to job posting");
  assert.ok(menu.includes('href="/post-a-job"'));
  // No page still says there are no prices.
  for (const f of ["src/app/(site)/page.tsx", "src/app/(site)/data/jobs/page.tsx", "src/lib/solutions.ts"]) assert.ok(!/haven't set prices|planning an API/.test(read(f).replaceAll("&apos;", "'")), f);
});

test("the slider's list matches what the API really allows", () => {
  const picker = read("src/components/data/PricePicker.tsx"), server = read("src/lib/dataApi/server.ts");
  assert.ok(picker.includes("2 calls a second, up to 500 calls a day") && picker.includes("5 calls a second, with no daily limit"));
  assert.match(server, /PER_SECOND = \{ free: 2, paid: 5 \}/);
  assert.match(read("supabase/migrations/069_data_api.sql"), /v_paid or u\.calls < 500/);
  assert.match(read("supabase/migrations/068_data_accounts.sql"), /revoked_at is null\) >= 5/);
});

test("the example on the home page uses a real call and fields the API sends", () => {
  const example = read("src/components/home/Example.tsx").split("export function InYourProduct")[1];
  const fields = [...example.matchAll(/&quot;([a-z_]+)&quot;<\/span>:/g)].map((m) => m[1]);
  const sent = read("src/lib/dataApi/shape.ts").split("export const toJob")[1];
  assert.equal(fields.length, 4);
  for (const f of fields) assert.match(sent, new RegExp(`\\b${f}:`), `the API sends ${f}`);
  assert.ok(example.includes("POST /v1/jobs/search") && !example.includes("Planned API"));
});
