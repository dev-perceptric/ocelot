import { test } from "node:test";
import assert from "node:assert/strict";
import { applyRate, daysLeft, firstReply, firstSteps, isBot, needs, replyLabel, type JobStat, type OverviewJob } from "../src/lib/hiringOverview.ts";

const now = new Date("2026-12-01T12:00:00Z").getTime();
const job = (o: Partial<OverviewJob>): OverviewJob => ({ id: "j", title: "Job", status: "published", expires_at: "2026-12-25T12:00:00Z", review_note: null, salary_min: 100, salary_max: 200, apply_method: "ocelot", ...o });
const stat = (o: Partial<JobStat>): JobStat => ({ job_id: "j", views: 0, views_week: 0, applies: 0, new_applies: 0, ...o });

test("what needs the company comes most urgent first", () => {
  const jobs = [
    job({ id: "a", title: "Designer", expires_at: "2026-12-04T10:00:00Z", salary_min: null, salary_max: null }),
    job({ id: "b", title: "Writer", status: "rejected", review_note: "Add the countries you can hire from." }),
    job({ id: "c", title: "Marketer" }),
  ];
  const stats = new Map([["a", stat({ job_id: "a", applies: 3 })], ["c", stat({ job_id: "c", new_applies: 5, applies: 9 })]]);
  const list = needs(jobs, stats, now);
  assert.deepEqual(list.map((n) => n.kind), ["new", "fix", "closing", "pay"]);
  assert.equal(list[0].strong + list[0].text, "5 new applicants for Marketer");
  assert.equal(list[1].text, " before it can go live: Add the countries you can hire from.");
  assert.equal(list[2].strong, "Designer closes in 3 days");
  assert.equal(list[2].text, ". 3 applicants so far.");
});

test("days left round up and stop at zero", () => {
  assert.equal(daysLeft("2026-12-02T13:00:00Z", now), 2);
  assert.equal(daysLeft("2026-11-30T00:00:00Z", now), 0);
  assert.equal(daysLeft(null, now), null);
});

test("applies per 100 views waits for 20 views", () => {
  assert.equal(applyRate(stat({ views: 19, applies: 5 })), null);
  assert.equal(applyRate(stat({ views: 1240, applies: 31 })), "2.5");
  assert.equal(applyRate(undefined), null);
});

test("first reply averages the wait to the company's first move", () => {
  const apps = [{ id: "1", submitted_at: "2026-11-01T00:00:00Z" }, { id: "2", submitted_at: "2026-11-02T00:00:00Z" }, { id: "3", submitted_at: "2026-11-03T00:00:00Z" }];
  const moves = new Map([["1", "2026-11-02T00:00:00Z"], ["2", "2026-11-04T00:00:00Z"]]);
  assert.equal(replyLabel(firstReply(apps, moves)), "1.5 days");
  assert.equal(replyLabel(firstReply(apps, new Map())), "None yet");
  assert.equal(replyLabel(3 * 3_600_000), "3 hours");
});

test("first steps for a new company", () => {
  const s = firstSteps({ logo: true, about: false, emailVerified: true, jobs: 0, members: 2 });
  assert.deepEqual(s.map((x) => [x.key, x.done]), [["about", false], ["email", true], ["job", false], ["team", true]]);
});

test("crawlers don't count as views", () => {
  assert.ok(isBot("Mozilla/5.0 (compatible; Googlebot/2.1)"));
  assert.ok(isBot(null));
  assert.ok(!isBot("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131 Safari/537.36"));
});
