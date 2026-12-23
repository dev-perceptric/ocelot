import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanCompanyName, sameCompany, siteCompany } from "../src/lib/ats/names.ts";

test("page names become company names", () => {
  assert.equal(cleanCompanyName("HackerRank Careers"), "HackerRank");
  assert.equal(cleanCompanyName(" Acme - Jobs "), "Acme");
  assert.equal(cleanCompanyName("Wise Worksite Field Sales "), "Wise Worksite Field Sales");
  assert.equal(cleanCompanyName("Careers"), "Careers", "a name is never emptied");
  assert.equal(cleanCompanyName("Jobber"), "Jobber");
});

test("a board belongs to the company Ocelot looked for", () => {
  for (const [a, b] of [["HackerRank", "HackerRank Careers"], ["Hacker Rank", "HackerRank"], ["Scale", "Scale AI"], ["Grafana", "Grafana Labs"],
    ["Ōura", "OURA"], ["Toast", "Toast, Inc."], ["The Trade Desk", "Trade Desk"]]) assert.ok(sameCompany(a, b), `${a} / ${b}`);
  for (const [a, b] of [["Wise", "Wise Worksite Field Sales"], ["Meta", "Addis Ababa University"], ["Disney", "Sgt. Pepper's Lonely Hearts Club Band"],
    ["Personio", "FD Sandbox"], ["EasyPost", "Postalia Belgium NV"]]) assert.ok(!sameCompany(a, b), `${a} / ${b}`);
});

test("the company is read from the name of a careers site, and a page's own name is no company", () => {
  for (const [site, company] of [
    ["Akamai Career Site", "Akamai"], ["Careers at Heathrow", "Heathrow"], ["Careers | BXP", "BXP"], ["UL Solutions External Career Site", "UL Solutions"],
    ["Candidate Experience Site - Department of Internal Affairs", "Department of Internal Affairs"], ["Blackmore_Career_Site_New", "Blackmore"],
    ["Oracle", "Oracle"], ["Dollar General External Career Site", "Dollar General"], ["Samuel, Son & Co. 1855", "Samuel, Son & Co. 1855"], ["شركة تطوير للخدمات التعليمية", "شركة تطوير للخدمات التعليمية"],
    ["Candidate Experience site", null], ["Careers", null], ["Global Career Site", null], ["Career Site  - New Applicants", null], ["Default", null], ["", null],
  ] as const) assert.equal(siteCompany(site), company, site);
});
