import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanPrefs, hasPrefs, levelsFromYears, matchChips, matchNotes, matchSearch, NO_PREFS, prefsFromProfile, type MatchPrefs } from "../src/lib/matches.ts";
import { readFilters } from "../src/lib/search.ts";

const prefs: MatchPrefs = { areas: ["marketing", "product"], where: ["remote", "hybrid"], countries: ["CA", "US"], levels: ["senior", "lead"], minPay: 100_000 };

test("prefs come from the profile, unknown values dropped", () => {
  assert.deepEqual(prefsFromProfile({ match_areas: ["marketing", "astrology"], open_to: ["remote"], work_countries: ["CA"], match_levels: ["senior", "boss"], match_min_pay: 75_000 }),
    { areas: ["marketing"], where: ["remote"], countries: ["CA"], levels: ["senior"], minPay: 75_000 });
  assert.deepEqual(prefsFromProfile(null), NO_PREFS);
  assert.ok(!hasPrefs(NO_PREFS));
  assert.ok(hasPrefs({ ...NO_PREFS, minPay: 50_000 }));
});

test("prefs from the browser are checked against the lists", () => {
  assert.deepEqual(cleanPrefs(prefs), prefs);
  assert.equal(cleanPrefs({ ...prefs, areas: ["astrology"] }), null);
  assert.equal(cleanPrefs({ ...prefs, minPay: 123 }), null);
  assert.equal(cleanPrefs({ ...prefs, countries: ["Canada"] }), null);
  assert.deepEqual(cleanPrefs({ ...prefs, minPay: null })?.minPay, null);
  assert.equal(cleanPrefs("nope"), null);
});

test("Use my profile adds the profile, but the person's own filters win and removed parts stay out", () => {
  assert.deepEqual(matchSearch(readFilters({ mine: "1" }), prefs),
    { where: ["remote", "hybrid"], level: ["senior", "lead"], minPay: 100_000, countries: ["CA", "US"], categories: ["marketing", "product"] });
  const own = matchSearch(readFilters({ mine: "1", where: "on_site", country: "SG", category: "sales", off: "level,pay" }), prefs);
  assert.deepEqual(own, {});
  assert.deepEqual(matchSearch(readFilters({ mine: "1", off: "area" }), prefs).categories, undefined);
});

test("the address carries Use my profile and what was taken out", async () => {
  const { filtersQuery } = await import("../src/lib/search.ts");
  const f = readFilters({ mine: "1", off: "area,moon,pay" });
  assert.deepEqual(f.off, ["area", "pay"]);
  assert.equal(filtersQuery(f), "?mine=1&off=area%2Cpay");
  assert.deepEqual(readFilters({ off: "area" }).off, [], "off means nothing without mine");
});

test("saved searches keep Use my profile so alerts follow the profile", async () => {
  const { fromSaved, toSaved } = await import("../src/lib/search.ts");
  const f = readFilters({ mine: "1", off: "pay" });
  const back = fromSaved("", JSON.parse(JSON.stringify(toSaved(f))));
  assert.equal(back.mine, true);
  assert.deepEqual(back.off, ["pay"]);
  assert.ok(!("mine" in toSaved(readFilters({}))));
});

test("Use my profile never gets a role or place page", async () => {
  const { seoPath } = await import("../src/lib/seo.ts");
  assert.equal(seoPath(readFilters({ mine: "1", where: "remote" })), null);
});

test("chips name each part, short when there are many", () => {
  assert.deepEqual(matchChips(prefs).map((c) => c.label), ["Marketing or Product", "Remote or Hybrid", "Canada or United States", "Senior or Lead", "$100k+ a year"]);
  assert.equal(matchChips({ ...NO_PREFS, countries: ["CA", "US", "GB"] })[0].label, "3 countries");
});

test("notes say how a job fits, only from what both sides say", () => {
  const job = { salary_min: 90_000, salary_max: 120_000, salary_period: "year", eligible_countries: ["US"], workplace: "remote", seniority: "senior" };
  assert.deepEqual(matchNotes(job, prefs), [
    { ok: true, text: "Pay meets your $100k" }, { ok: true, text: "Remote OK in United States" }, { ok: true, text: "Senior fits your level" },
  ]);
  const off = { salary_min: 50_000, salary_max: 60_000, salary_period: "year", eligible_countries: ["GB"], workplace: "on_site", seniority: "mid" };
  assert.deepEqual(matchNotes(off, prefs).map((n) => n.ok), [false, false, false, false]);
  assert.deepEqual(matchNotes({ ...job, salary_period: "hour" }, NO_PREFS), []);
});

test("levels from years of experience", () => {
  assert.deepEqual(levelsFromYears(1), ["entry"]);
  assert.deepEqual(levelsFromYears(6), ["senior"]);
  assert.deepEqual(levelsFromYears(12), ["senior", "lead"]);
  assert.deepEqual(levelsFromYears(null), []);
});
