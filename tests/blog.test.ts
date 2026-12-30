import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { inline, type Block } from "../src/lib/apiDocs/markdown.ts";
import { allPosts, faqOf, livePosts, logoOf, picksOf, postData, readPost, shotExists } from "../src/lib/blog.ts";
import { PAGES, pathOf } from "../src/lib/apiDocs/pages.ts";
import { SIGNAL_PAGES } from "../src/lib/signalPages.ts";
import { SOLUTIONS } from "../src/lib/solutions.ts";

const root = new URL("..", import.meta.url).pathname;
const posts = allPosts(), slugs = new Set(posts.map((p) => p.slug));
const wordsOf = (b: Block): string[] => (b.kind === "text" || b.kind === "heading" ? [b.text] : b.kind === "list" ? b.items : b.kind === "table" ? [...b.head, ...b.rows.flat()] : []);
const text = (slug: string) => readFileSync(`${root}content/blog/${slug}.md`, "utf8");

test("every post has its cover, and tools have logos", () => {
  assert.ok(posts.length > 0);
  const covers = new Set((JSON.parse(readFileSync(`${root}scripts/blog-covers/covers.json`, "utf8")) as { slug: string }[]).map((c) => c.slug));
  for (const p of posts) {
    for (const end of ["webp", "jpg"]) assert.ok(existsSync(`${root}public/blog/${p.slug}.${end}`), `${p.slug}.${end}`);
    assert.ok(covers.has(p.slug), `${p.slug} isn't in covers.json`);
    for (const t of p.tools) assert.ok(logoOf(t.name), `${p.slug}: no logo for ${t.name}`);
    for (const b of p.blocks) if (b.kind === "part" && b.name === "shot") assert.ok(shotExists(b.arg.split("|")[0].trim()), `${p.slug}: ${b.arg}`);
  }
});

test("titles and descriptions fit in search results, and the tool count matches the title", () => {
  for (const p of posts) {
    assert.ok(p.seo.length <= 60, `${p.slug}: ${p.seo.length} letters in "seo"`);
    assert.ok(p.description.length >= 80 && p.description.length <= 160, `${p.slug}: ${p.description.length} letters in "description"`);
    const n = /^(\d+) Best/.exec(p.title);
    if (n) assert.equal(p.tools.length, Number(n[1]), p.slug);
  }
});

test("every link inside a post goes somewhere", () => {
  const known = new Set(["/", "/jobs", "/blog", "/signals", "/solutions", "/companies", "/pricing", "/post-a-job", "/early-access", "/data/jobs", "/data/tech-stack", "/data/buying-signals", "/terms/api",
    ...PAGES.map((p) => pathOf(p.slug)), ...SOLUTIONS.map((s) => `/solutions/${s.slug}`), ...SIGNAL_PAGES.map((s) => `/signals/${s.slug}`), ...posts.map((p) => `/blog/${p.slug}`)]);
  for (const p of posts) {
    for (const s of p.related) assert.ok(slugs.has(s), `${p.slug}: related ${s}`);
    for (const l of p.blocks.flatMap(wordsOf).flatMap(inline)) if (l.kind === "link" && l.href.startsWith("/blog/")) assert.ok((posts.find((x) => `/blog/${x.slug}` === l.href)?.publish ?? "z") <= p.publish, `${p.slug}: ${l.href} goes live later than this post`);
    for (const l of p.blocks.flatMap(wordsOf).flatMap(inline)) if (l.kind === "link") assert.ok(l.href.startsWith("https://") || known.has(l.href.replace(/[?#].*$/, "")), `${p.slug}: ${l.href}`);
    const ids = p.blocks.flatMap((b) => (b.kind === "heading" ? [b.id] : []));
    assert.equal(new Set(ids).size, ids.length, `${p.slug} has two headings with the same address`);
  }
});

test("posts that list Ocelot say it's ours, and the finder only names tools in the post", () => {
  for (const p of posts) {
    if (p.tools.some((t) => t.name === "Ocelot")) assert.ok(p.blocks.some((b) => b.kind === "part" && b.name === "ours"), p.slug);
    for (const b of p.blocks) if (b.kind === "code") for (const x of picksOf(b.code).picks) assert.ok(p.tools.some((t) => t.name === x.tool), `${p.slug}: ${x.tool}`);
  }
});

test("questions reach search engines", () => {
  for (const p of posts) {
    const faq = faqOf(p.blocks);
    assert.ok(faq.length >= 3 && faq.every((f) => f.q.endsWith("?") && f.a.length), p.slug);
    assert.ok(postData(p, "https://joinocelot.com").some((d) => d["@type"] === "FAQPage"));
  }
});

test("the brand's voice: words we don't use", () => {
  for (const p of posts) assert.doesNotMatch(text(p.slug), /\b(quietly|delve|unlock|leverage|seamless|robust|game-changer|supercharge|obviously|simply|furthermore|moreover|hunt(ing|er)?\b(?!\.)|prey)\b|!!|—/i, p.slug);
});

test("a post with something missing at the top is refused", () => {
  assert.throws(() => readPost("x", "---\ntitle: A\n---\nWords"), /missing/);
});

test("a post stays hidden until its time", () => {
  const last = posts[0], at = Date.parse(last.publish);
  assert.ok(!livePosts(at - 1).some((p) => p.slug === last.slug));
  assert.ok(livePosts(at).some((p) => p.slug === last.slug));
});

test("the plan has 200 different posts, and marks the written ones", () => {
  const [head, ...rows] = readFileSync(`${root}content/blog-plan.csv`, "utf8").trim().split("\n");
  const at = head.split(",").indexOf("slug"), end = head.split(",").indexOf("status");
  const cells = rows.map((r) => r.match(/("([^"]|"")*"|[^,]*)(,|$)/g)!.map((c) => c.replace(/,$/, "")));
  assert.equal(new Set(cells.map((c) => c[at])).size, 200);
  const when = head.split(",").indexOf("publish");
  for (const p of posts) assert.equal(cells.find((c) => c[at] === p.slug)?.[when], p.publish, `${p.slug}: the plan and the post give different times`);
  assert.deepEqual(cells.filter((c) => c[end] === "written").map((c) => c[at]).sort(), readdirSync(`${root}content/blog`).map((f) => f.slice(0, -3)).sort());
});
