// The stage every blog cover stands on: seeds, logos, the calendar floor and the list of things in a scene.
// kit.mjs draws the objects, scenes.mjs arranges them and covers.mjs renders the files.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { at, OBJ, stand, flat, useLogos, r2 } from "./kit.mjs";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const PUB = join(HERE, "..", "..", "public");
const MARK = join(HERE, "..", "..", "src", "app", "icon.svg");
const OUT = join(PUB, "blog");
const W = 1200;
const H = 630;

// ─── Seeds ───────────────────────────────────────────────────────────────────────────────────────────────────────

function hashOf(s) { let h = 2166136261; for (const ch of s) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; }
function rngFor(seed) {
  let a = hashOf(seed);
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ─── Logos ───────────────────────────────────────────────────────────────────────────────────────────────────────

const dataUrl = (file, type) => `data:${type};base64,${readFileSync(file).toString("base64")}`;
const cache = new Map();
const toolLogo = (name) => { if (!cache.has(name)) cache.set(name, name === "ocelot" ? dataUrl(MARK, "image/svg+xml") : dataUrl(join(HERE, "logos", `${name}.png`), "image/png")); return cache.get(name); };

// A logo on a face w units wide, with a thin white rim.
// eslint-disable-next-line react-hooks/rules-of-hooks -- not a React hook, it only shares the prefix
useLogos((kind, w) => {
  const s = w * 0.78, m = (w - s) / 2;
  return `<g class="logo"><svg x="${r2(m)}" y="${r2(m)}" width="${r2(s)}" height="${r2(s)}" viewBox="0 0 100 100"><image href="${toolLogo(kind)}" width="100" height="100" clip-path="url(#lr)" preserveAspectRatio="xMidYMid slice"/></svg></g>`;
});

// ─── The floor: tiles, seen from the same corner ─────────────────────────────────────────────────
// Rounded tiles in rows of seven, lying on the ground. They fill in toward the edges and leave the middle clear.

const TONE = {
  paper: { bg: "#fafafa", day: "#efefec", on: "#fff08a" },
  yolk: { bg: "#fffce3", day: "#fff6b0", on: "#ffe94d" },
  sun: { bg: "#ffe100", day: "#f7d900", on: "#ffee66" },
};
function floor(tone, rnd) {
  const T = TONE[tone], P = at(W / 2, H / 2, 1), step = 58, cell = 46;
  let a = "", b = "";
  for (let i = -14; i <= 14; i++) for (let j = -14; j <= 14; j++) {
    const x = i * step + Math.floor(i / 7) * 16, y = j * step, [sx, sy] = P(x + cell / 2, y + cell / 2, 0);
    if (sx < -60 || sx > W + 60 || sy < -40 || sy > H + 40) continue;
    const e = Math.min(1, Math.max(0, (Math.hypot((sx - W / 2) / (W * 0.5), (sy - H * 0.52) / (H * 0.56)) - 0.7) / 0.5));
    if (rnd() > e * 0.62) continue;
    const q = [[x + 9, y], [x + cell - 9, y], [x + cell, y + 9], [x + cell, y + cell - 9], [x + cell - 9, y + cell], [x + 9, y + cell], [x, y + cell - 9], [x, y + 9]].map(([u, v]) => P(u, v, 0));
    const c = [[x + cell, y], [x + cell, y + cell], [x, y + cell], [x, y]].map(([u, v]) => P(u, v, 0)), f = (p) => `${r2(p[0])} ${r2(p[1])}`;
    const d = `M${f(q[0])}L${f(q[1])}Q${f(c[0])} ${f(q[2])}L${f(q[3])}Q${f(c[1])} ${f(q[4])}L${f(q[5])}Q${f(c[2])} ${f(q[6])}L${f(q[7])}Q${f(c[3])} ${f(q[0])}Z`;
    if (rnd() < 0.075) b += d; else a += d;
  }
  return `<rect width="${W}" height="${H}" fill="${T.bg}"/><path d="${a}" fill="${T.day}"/><path d="${b}" fill="${T.on}"/>`;
}

// ─── A scene is a list of things on the floor, drawn back to front ───────────────────────────────────────────────

class Scene {
  constructor(spec) {
    this.spec = spec;
    this.rnd = rngFor(`${spec.slug}:${spec.take || 2}`); // "take": another number, another arrangement
    this.items = [];
    this.saw = []; // the names of the objects and logos put down, for the alt text
    this.logos = [];
    this.wires = "";
    this.flip = this.rnd() < 0.5;
    this.face = this.flip ? "y" : "x";
  }
  x(sx) { return this.flip ? W - sx : sx; }
  /** Puts an object's floor point at (sx, sy). Side to side is mirrored on half the covers. */
  put(name, sx, sy, s = 1, o = {}) { this.saw.push(name); for (const k of [...(o.nets || []), ...(o.logos || []), o.a, o.b, o.logo]) if (k) this.logos.push(k); const X = this.x(sx); this.items.push([sy + (o.dz || 0), OBJ[name](at(X, sy, s), { face: this.face, rnd: this.rnd, ...o })]); return this; }
  logo(kind, sx, sy, w = 130, o = {}) { if (kind) this.logos.push(kind); if (kind) this.items.push([sy + (o.dz || 0), stand(at(this.x(sx), sy, 1), kind, { w, face: this.face, ...o }), "logo"]); return this; }
  tile(kind, sx, sy, w = 130, o = {}) { if (kind) this.logos.push(kind); if (kind) this.items.push([sy + (o.dz || 0), flat(at(this.x(sx), sy, 1), kind, { w, ...o }), "logo"]); return this; }
  raw(f, sx, sy, s = 1, o = {}) { this.items.push([sy + (o.dz || 0), f(at(this.x(sx), sy, s), this.face), o.kind]); return this; }
  at(sx, sy, s = 1) { return at(this.x(sx), sy, s); }
  /** Makes one thing of everything put down since item n, so it moves as one. */
  group(n) { const g = this.items.splice(n); this.items.push([g[0][0], g.map((i) => i[1]).join("")]); return this; }
  /** A dashed run along the floor from one spot to another, turning once on the grid. */
  wire(ax, ay, bx, by, o = {}) {
    const a = [this.x(ax), ay], b = [this.x(bx), by], dx = b[0] - a[0], dy = b[1] - a[1];
    const u = (dx + 2 * dy) / 2, first = o.turn ?? this.flip, m = first ? [a[0] + u, a[1] + u / 2] : [b[0] - u, b[1] - u / 2];
    this.wires += `<path class="nf wire" d="M${r2(a[0])} ${r2(a[1])}L${r2(m[0])} ${r2(m[1])}L${r2(b[0])} ${r2(b[1])}"/>`;
    return this;
  }
  svg() { return this.wires + this.items.sort((a, b) => a[0] - b[0]).map((i) => `<g class="it" data-kind="${i[2] || ""}">${i[1]}</g>`).join(""); }
}

export { Scene, floor, rngFor, hashOf, TONE, W, H, OUT };
