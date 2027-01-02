import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanCompanyName, companyInTexts, sameCompany, siteCompany } from "../src/lib/ats/names.ts";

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

test("an employer's name is read from its jobs only when they agree on it", () => {
  const eeo = "Birch Hill Foods, Inc. is an equal opportunity employer.";
  assert.equal(companyInTexts([`Cook\n${eeo}`, `Driver\n${eeo}`, "Clerk\nFile papers."]), "Birch Hill Foods, Inc.");
  assert.equal(companyInTexts(["Paid Holidays\nBirch Hill is hiring", "Life Insurance\nAt Birch Hill, we care"]), "Birch Hill", "a heading doesn't run into the name");
  assert.equal(companyInTexts(["Queens is a small college.\nAbout Queens College of Art", "Join Queens College of Art"]), "Queens College of Art", "the whole name");
  assert.equal(companyInTexts(["Texas Steel Works (TSI) makes beams.\nTSI is an equal opportunity employer", "Join TSI"]), "Texas Steel Works", "initials are spelled out");
  for (const texts of [
    [eeo],                                                         // one job isn't enough
    [eeo, "Cook lunch.", "Drive.", "File papers."],                // most jobs say nothing
    ["TSI is an equal opportunity employer", "Join TSI"],          // many companies share their initials
    ["Safety is a core value", "Safety is a must"], ["The Company is an equal opportunity employer", "The Company is hiring"],
    ["We are a Federally Qualified Health Center", "Our Federally Qualified Health Center is growing"],
    ["Oak Farms is hiring", "Elm Farms is hiring"], ["Work With Us is a heading", "About Work With Us"], ["The Authority is hiring", "Join the Authority"], [],
  ]) assert.equal(companyInTexts(texts), null, texts.join(" / "));
});

test("an employer's name keeps its accents", () => {
  assert.equal(companyInTexts(["About Hawaiʻi Island Health", "Join Hawaiʻi Island Health today"]), "Hawaiʻi Island Health");
  assert.equal(companyInTexts(["Élan Café is hiring", "Élan Café offers tips"]), "Élan Café");
});
