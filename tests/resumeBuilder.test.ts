import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  LIMITS, cleanMonth, cleanResume, dateRange, emptyJob, notReady, pdfFileName, prefillResume, resumeBlocks, splitSkills, wrapText,
  type ResumeData,
} from "../src/lib/resumeBuilder.ts";
import { resumePdf } from "../src/lib/resumePdf.ts";
import { guessResumeAreas, pdfText } from "../src/lib/resumeText.ts";

const fonts = {
  regular: readFileSync(new URL("../assets/fonts/lato-regular.woff", import.meta.url)),
  bold: readFileSync(new URL("../assets/fonts/lato-bold.woff", import.meta.url)),
};

const sample = (): ResumeData => cleanResume({
  contact: { name: "Nguyễn Thị Hoa", email: "hoa@mail.test", phone: "+84 90 123 4567", city: "Ho Chi Minh City", links: ["linkedin.com/in/hoa"] },
  headline: "Growth marketer",
  summary: "Seven years running paid and lifecycle campaigns for consumer apps.",
  experience: [
    { id: "a1", title: "Growth Marketing Manager", company: "Acme", place: "Remote", start: "2022-03", current: true,
      bullets: ["• Grew signups 40% in a year", "Ran a $2M budget across search and social"] },
    { id: "a2", title: "Marketing Specialist", company: "Beta", place: "Hanoi", start: "2019-01", end: "2022-02", bullets: [] },
  ],
  education: [{ id: "e1", school: "Foreign Trade University", degree: "BA Marketing", start: "2014", end: "2018" }],
  skills: ["SEO", "Google Ads", "SQL"],
  languages: [{ id: "l1", name: "Vietnamese", level: "Native" }, { id: "l2", name: "English", level: "Fluent" }],
});

test("months are a year or a year and month", () => {
  assert.equal(cleanMonth("2024-03"), "2024-03");
  assert.equal(cleanMonth("2024"), "2024");
  assert.equal(cleanMonth("2024-13"), "2024");
  assert.equal(cleanMonth("03/2024"), "");
  assert.equal(cleanMonth("1820"), "");
  assert.equal(cleanMonth(2024), "");
});

test("date ranges read like a résumé", () => {
  assert.equal(dateRange("2022-03", "", true), "Mar 2022 – Present");
  assert.equal(dateRange("2019", "2023"), "2019 – 2023");
  assert.equal(dateRange("2021-05", "2021-05"), "May 2021");
  assert.equal(dateRange("", "2020-01"), "Jan 2020");
  assert.equal(dateRange("", ""), "");
});

test("whatever the browser sends is cut down to the form's shape", () => {
  const d = cleanResume({
    contact: { name: "A\u0007na\nLee", links: ["a", "b", "c", "d", "e", 7] },
    experience: Array.from({ length: 40 }, () => ({ title: "x".repeat(500), current: true, end: "2020", bullets: "not a list" })),
    skills: "SQL",
    paper: "legal",
    extra: "<script>",
  });
  assert.equal(d.contact.name, "Ana Lee");
  assert.equal(d.contact.links.length, LIMITS.links);
  assert.equal(d.experience.length, LIMITS.jobs);
  assert.equal(d.experience[0].title.length, LIMITS.short);
  assert.equal(d.experience[0].end, "", "a current job has no end");
  assert.deepEqual(d.experience[0].bullets, []);
  assert.deepEqual(d.skills, []);
  assert.equal(d.paper, "letter");
  assert.ok(!("extra" in d));
  assert.deepEqual(cleanResume(null).experience, []);
});

test("skills split on commas and drop repeats", () => {
  assert.deepEqual(splitSkills("SQL, Python; sql,\nC++ ,  "), ["SQL", "Python", "C++"]);
});

test("the form starts with what Ocelot knows", () => {
  const d = prefillResume({ name: " Hoa ", email: "hoa@mail.test", city: "Hanoi", links: ["https://linkedin.com/in/hoa", ""], languages: ["Vietnamese"] }, "a4");
  assert.equal(d.contact.name, "Hoa");
  assert.deepEqual(d.contact.links, ["https://linkedin.com/in/hoa"]);
  assert.equal(d.languages[0].name, "Vietnamese");
  assert.equal(d.experience.length, 1, "one empty job to fill in");
  assert.equal(d.paper, "a4");
});

test("the layout leaves out empty entries and sections", () => {
  const d = sample();
  d.experience.push(emptyJob());
  const b = resumeBlocks(d);
  assert.deepEqual(b.sections.map((s) => s.title), ["Summary", "Experience", "Education", "Skills", "Languages"]);
  const job = b.sections[1].items[0];
  assert.equal(job.heading, "Growth Marketing Manager");
  assert.equal(job.sub, "Acme, Remote");
  assert.equal(job.dates, "Mar 2022 – Present");
  assert.deepEqual(job.bullets, ["Grew signups 40% in a year", "Ran a $2M budget across search and social"], "typed bullet marks are dropped");
  assert.equal(b.sections[1].items.length, 2);
  assert.equal(b.sections[4].items[0].text, "Vietnamese (Native), English (Fluent)");
  assert.deepEqual(b.contact, ["Ho Chi Minh City", "+84 90 123 4567", "hoa@mail.test", "linkedin.com/in/hoa"]);
});

test("a résumé needs a name and something to show", () => {
  assert.equal(notReady(cleanResume({})), "Add your name first.");
  assert.equal(notReady(cleanResume({ contact: { name: "Hoa" }, skills: ["SQL"] })), "Add a summary, a job or a school first.");
  assert.equal(notReady(sample()), null);
});

test("text wraps to the width and long words break", () => {
  const measure = (s: string) => s.length;
  assert.deepEqual(wrapText("one two three four", 9, measure), ["one two", "three", "four"]);
  assert.deepEqual(wrapText("abcdefghijkl", 5, measure), ["abcde", "fghij", "kl"]);
  assert.deepEqual(wrapText("a\n\nb\n", 10, measure), ["a", "", "b"]);
  assert.deepEqual(wrapText("", 10, measure), []);
});

test("download names are safe", () => {
  assert.equal(pdfFileName("Hoa / Marketing: 2026"), "Hoa Marketing 2026.pdf");
  assert.equal(pdfFileName("  "), "Résumé.pdf");
});

test("the PDF holds real text that Ocelot's own reader can read", async () => {
  await Promise.all((["classic", "modern"] as const).map(async (template) => {
    const made = await resumePdf(sample(), template, fonts);
    const head = new TextDecoder().decode(made.bytes.subarray(0, 5));
    assert.equal(head, "%PDF-");
    assert.equal(made.pages, 1);
    assert.deepEqual(made.missing, []);
    const text = pdfText(made.bytes);
    assert.ok(text.includes("Growth Marketing Manager"));
    assert.ok(text.includes("Nguyễn Thị Hoa"));
    assert.deepEqual(guessResumeAreas(text, "resume.pdf"), ["marketing"]);
  }));
});

test("long résumés turn the page, and letters the font lacks are named", async () => {
  const d = sample();
  d.experience = Array.from({ length: 12 }, (_, i) => ({ ...emptyJob(), title: `Role ${i}`, company: "Co", bullets: Array.from({ length: 6 }, () => "Did a thing that took a long sentence to explain properly and well.") }));
  d.contact.name = "Hoa 花";
  d.paper = "a4";
  const made = await resumePdf(d, "classic", fonts);
  assert.ok(made.pages >= 2);
  assert.deepEqual(made.missing, ["花"]);
});
