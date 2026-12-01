import { test } from "node:test";
import assert from "node:assert/strict";
import { DOCX, PDF, fileSize, isResumePath, resumeName, sniffResume } from "../src/lib/resumes.ts";

const bytes = (...parts: (string | number[])[]) =>
  new Uint8Array(parts.flatMap((p) => (typeof p === "string" ? Array.from(p, (c) => c.charCodeAt(0)) : p)));
const ZIP = [0x50, 0x4b, 0x03, 0x04];
const uid = "00000000-0000-0000-0000-00000000000d";

test("a PDF is known by its first bytes", () => {
  assert.equal(sniffResume(bytes("%PDF-1.7\n...")), PDF);
});
test("a Word file is a zip that holds word/document.xml", () => {
  assert.equal(sniffResume(bytes(ZIP, "....[Content_Types].xml....word/document.xml....")), DOCX);
});
test("other zips, renamed files and empty files are refused", () => {
  assert.equal(sniffResume(bytes(ZIP, "....[Content_Types].xml....xl/workbook.xml")), null);
  assert.equal(sniffResume(bytes("MZ\x90\x00 not a pdf")), null);
  assert.equal(sniffResume(bytes("<html>%PDF-")), null);
  assert.equal(sniffResume(new Uint8Array()), null);
});
test("only paths in your own folder with a random id", () => {
  assert.ok(isResumePath(`${uid}/0f8e4a52-6d2c-4e7b-9a1f-3c5d7e9b1a2c.pdf`, uid));
  assert.ok(isResumePath(`${uid}/0f8e4a52-6d2c-4e7b-9a1f-3c5d7e9b1a2c.docx`, uid));
  assert.ok(!isResumePath(`00000000-0000-0000-0000-00000000000c/0f8e4a52-6d2c-4e7b-9a1f-3c5d7e9b1a2c.pdf`, uid));
  assert.ok(!isResumePath(`${uid}/../x/0f8e4a52-6d2c-4e7b-9a1f-3c5d7e9b1a2c.pdf`, uid));
  assert.ok(!isResumePath(`${uid}/0f8e4a52-6d2c-4e7b-9a1f-3c5d7e9b1a2c.exe`, uid));
});
test("names come from the file name", () => {
  assert.equal(resumeName("Hoa Nguyen CV (2026).pdf"), "Hoa Nguyen CV (2026)");
  assert.equal(resumeName("cv.DOCX"), "cv");
  assert.equal(resumeName(".pdf"), "Résumé");
  assert.equal(resumeName("x".repeat(200) + ".pdf").length, 120);
});
test("sizes read in KB or MB", () => {
  assert.equal(fileSize(300 * 1024), "300 KB");
  assert.equal(fileSize(200), "1 KB");
  assert.equal(fileSize(2.5 * 1024 * 1024), "2.5 MB");
});

// ---------- Résumé sync ----------
import { deflateRawSync, deflateSync } from "node:zlib";
import { bestResume, isOld, pickReason, pickResume, resumeResults, type ResumeChoice } from "../src/lib/resumes.ts";
import { docxText, guessResumeAreas, parseCMap, pdfText, resumeText, unzipEntry } from "../src/lib/resumeText.ts";

const r = (id: string, areas: string[], created_at: string, isDefault = false): ResumeChoice => ({ id, name: id, areas, isDefault, created_at });
const list = [r("general", [], "2026-01-01"), r("mkt", ["marketing"], "2026-03-01"), r("mkt-new", ["marketing"], "2026-05-01"), r("eng", ["engineering"], "2026-02-01", true)];

test("the résumé tagged for the job's area is picked, newest first", () => {
  assert.deepEqual(pickResume(list, "marketing"), { id: "mkt-new", name: "mkt-new", why: "area", area: "marketing" });
  assert.equal(pickReason(pickResume(list, "marketing")!), "tagged for Marketing");
});
test("among résumés tagged for the area, the default wins", () => {
  const withDefault = [r("a", ["sales"], "2026-01-01", true), r("b", ["sales"], "2026-06-01")];
  assert.equal(pickResume(withDefault, "sales")?.id, "a");
});
test("with nothing tagged, the default, then the newest", () => {
  assert.equal(pickResume(list, "finance")?.id, "eng");
  assert.equal(pickReason(pickResume(list, "finance")!), "your default");
  const noDefault = list.map((x) => ({ ...x, isDefault: false }));
  assert.equal(pickResume(noDefault, null)?.id, "mkt-new");
  assert.equal(pickReason(pickResume(noDefault, null)!), "your newest");
  assert.equal(pickResume([], "marketing"), null);
});

test("results count jobs a résumé went to, and how far they got", () => {
  const cards = [
    { id: "1", resume_id: "a", stage: "applied", applied_at: "2026-11-01" },
    { id: "2", resume_id: "a", stage: "rejected", applied_at: "2026-11-02" }, // reached interviewing first
    { id: "3", resume_id: "a", stage: "offer", applied_at: null },           // made at Offer, never at Applied
    { id: "4", resume_id: "a", stage: "saved", applied_at: null },           // not sent yet
    { id: "5", resume_id: "b", stage: "archived", applied_at: null },        // saved, then archived
    { id: "6", resume_id: "b", stage: "applied", applied_at: "2026-11-03" }, // has an interview on the card
    { id: "7", resume_id: null, stage: "accepted", applied_at: null },
  ];
  const events = [{ item_id: "2", detail: { from: "applied", to: "interviewing" } }, { item_id: "2", detail: { from: "interviewing", to: "rejected" } }];
  const stats = resumeResults(cards, events, ["6"]);
  assert.deepEqual(stats.get("a"), { sent: 3, interviews: 2, offers: 1 });
  assert.deepEqual(stats.get("b"), { sent: 1, interviews: 1, offers: 0 });
  assert.equal(stats.size, 2);
});
test("the best résumé needs 3 jobs and a clear lead", () => {
  assert.equal(bestResume(new Map([["a", { sent: 6, interviews: 3, offers: 1 }], ["b", { sent: 4, interviews: 1, offers: 0 }]])), "a");
  assert.equal(bestResume(new Map([["a", { sent: 2, interviews: 2, offers: 0 }], ["b", { sent: 4, interviews: 1, offers: 0 }]])), "b");
  assert.equal(bestResume(new Map([["a", { sent: 4, interviews: 2, offers: 0 }], ["b", { sent: 6, interviews: 3, offers: 0 }]])), null);
  assert.equal(bestResume(new Map([["a", { sent: 5, interviews: 0, offers: 0 }]])), null);
});
test("a résumé over six months old is flagged", () => {
  const now = new Date("2026-12-01").getTime();
  assert.ok(isOld("2026-02-20", now));
  assert.ok(!isOld("2026-10-14", now));
});

// A tiny zip with one deflated file, as Word writes it.
function zip(name: string, content: string) {
  const data = deflateRawSync(Buffer.from(content));
  const n = Buffer.from(name);
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8); local.writeUInt32LE(data.length, 18); local.writeUInt16LE(n.length, 26);
  const central = Buffer.alloc(46); central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(8, 10); central.writeUInt32LE(data.length, 20); central.writeUInt16LE(n.length, 28); central.writeUInt32LE(0, 42);
  const cdStart = local.length + n.length + data.length;
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10); end.writeUInt32LE(central.length + n.length, 12); end.writeUInt32LE(cdStart, 16);
  return new Uint8Array(Buffer.concat([local, n, data, central, n, end]));
}

test("a Word file's text is read from word/document.xml", () => {
  const xml = `<w:document><w:body><w:p><w:r><w:t>Hoa Nguyen</w:t></w:r></w:p><w:p><w:r><w:t>Senior Content Marketing Manager</w:t></w:r></w:p><w:p><w:r><w:t>SEO &amp; content</w:t></w:r></w:p></w:body></w:document>`;
  const file = zip("word/document.xml", xml);
  assert.ok(unzipEntry(file, "word/document.xml"));
  assert.equal(unzipEntry(file, "word/other.xml"), null);
  assert.deepEqual(docxText(file).split("\n").filter(Boolean), ["Hoa Nguyen", "Senior Content Marketing Manager", "SEO & content"]);
  assert.equal(resumeText(new Uint8Array([1, 2, 3]), "application/vnd.openxmlformats-officedocument.wordprocessingml.document"), "");
});

test("a PDF's plain text is read from its page streams", () => {
  const page = "BT /F1 12 Tf 72 720 Td (Senior Software Engineer) Tj 0 -14 Td [(Back)-20(end engineer \\(Go\\))] TJ ET";
  const packed = deflateSync(Buffer.from(page));
  const pdf = Buffer.concat([
    Buffer.from("%PDF-1.7\n1 0 obj\n<< /Length " + packed.length + " /Filter /FlateDecode >>\nstream\n", "latin1"), packed,
    Buffer.from("\nendstream\nendobj\n2 0 obj\n<< /Length 20 /Subtype /Image >>\nstream\n(Not text at all) Tj\nendstream\n%%EOF", "latin1"),
  ]);
  const lines = pdfText(new Uint8Array(pdf)).split("\n").filter(Boolean);
  assert.deepEqual(lines, ["Senior Software Engineer", "Backend engineer (Go)"]);
});

test("PDFs that store glyph numbers are read through the font's ToUnicode map", () => {
  const cmap = "begincmap\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n2 beginbfchar\n<0003> <0020>\n<0010> <0053>\nendbfchar\n1 beginbfrange\n<0011> <0013> <0061>\nendbfrange\nendcmap";
  const f = parseCMap(cmap);
  assert.equal(f.bytes, 2);
  assert.equal(f.map.get(0x12), "b");
  const page = "BT /F4 12 Tf 72 720 Td <00100011001200130003001000110012> Tj ET";
  const pdf = [
    "%PDF-1.7", "1 0 obj\n<< /Type /Page /Resources << /Font << /F4 2 0 R >> >> /Contents 4 0 R >>\nendobj",
    "2 0 obj\n<< /Type /Font /Subtype /Type0 /ToUnicode 3 0 R >>\nendobj",
    `3 0 obj\n<< /Length ${cmap.length} >>\nstream\n${cmap}\nendstream\nendobj`,
    `4 0 obj\n<< /Length ${page.length} >>\nstream\n${page}\nendstream\nendobj`, "%%EOF",
  ].join("\n");
  assert.equal(pdfText(new Uint8Array(Buffer.from(pdf, "latin1"))), "Sabc Sab");
});

test("job areas come from the titles in a résumé, else its file name", () => {
  const text = "Hoa Nguyen\nSenior Content Marketing Manager\nMarketing Manager, Acme\nEmail marketing specialist\nSkills\nExcel";
  assert.deepEqual(guessResumeAreas(text, "cv.pdf"), ["marketing"]);
  const mixed = "Product Designer\nUX designer, Beta\nFrontend Developer\nFront-end engineer, Gamma\nDesign lead";
  assert.deepEqual(guessResumeAreas(mixed), ["design", "engineering"]);
  assert.deepEqual(guessResumeAreas("", "Hoa_Nguyen_Sales_Manager.pdf"), ["sales"]);
  assert.deepEqual(guessResumeAreas("", "resume-2026.pdf"), []);
});
