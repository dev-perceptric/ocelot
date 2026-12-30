// The cover kit: everything a blog cover is built from, drawn with the Hairline engine's geometry
// (site/build/hairline.js, MIT, https://github.com/lucasmarkes/hairline).
//
// One camera for every object, so any two can share a floor: +x runs down to the right, +y down to the left, z up.
// at(sx, sy, s) puts an object's floor point on the 1200 x 630 canvas; one unit along x is (s, s/2) px.
// Every object is a function (P, options) that returns SVG. Classes carry the look (see CSS in covers.mjs):
//   sil  the outline     nf lo  a dim inner line     hi  the one yellow part     fo  a fill with no line     ink  solid ink

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import HL from "./hairline.js";

const { Cam, proj, facing, rrect, circ, hull, poly, open, ringAt, run, fillet, r2, lerp } = HL;
const HERE = fileURLToPath(new URL(".", import.meta.url));
const GLYPHS = JSON.parse(readFileSync(join(HERE, "art", "glyphs.json"), "utf8"));
const Z = Math.sqrt(1.5);
let ids = 0;

// ─── Placing ─────────────────────────────────────────────────────────────────────────────────────────────────────

export function at(sx, sy, s = 1) {
  const C = Cam(45, 0.5, Math.SQRT2 * s);
  C.ox = sx; C.oy = sy;
  const P = proj(C);
  return Object.assign((x, y, z) => P(x, y, z), { s, front: facing(C) });
}
/** A spot inside another object's space: (x, y, z) becomes the new origin. */
export const sub = (P, x, y, z, s = 1) => Object.assign((a, b, c) => P(x + a * s, y + b * s, z + c * s), { s: P.s * s, front: P.front });

const p = (d, c = "") => (d ? `<path class="${c}" d="${d}"/>` : "");
const sil = (c) => `sil${c ? ` ${c}` : ""}`;
const move = (ring, x, y) => ring.map((q) => ({ u: q.u + x, v: q.v + y, nu: q.nu, nv: q.nv }));
export const line = (P, pts, c = "nf lo") => p(open(pts.map((q) => P(...q))), c);

// ─── Solids ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** A rounded block standing on z0. */
export function box(P, x0, y0, x1, y1, z0, z1, o = {}) {
  const r = o.r ?? 8, b = o.b ?? 3.5, n = o.n ?? 6;
  const ring = rrect(x0, y0, x1, y1, r, n), inner = rrect(x0 + b, y0 + b, x1 - b, y1 - b, Math.max(0.5, r - b), n);
  return solid2(P, ring, z0, z1, o.c) + (o.flat ? "" : p(open(ringAt(P, run(inner, P.front), z1)), `nf ${o.c === "hi" ? "cr" : "lo"}`));
}
// The outline of a standing solid, with its top a shade lighter than its sides, so it reads at thumbnail size.
function solid2(P, ring, z0, z1, c) {
  const d = poly(hull(ringAt(P, ring, z1).concat(ringAt(P, ring, z0))));
  const hi = c === "hi";
  return p(d, `fo ${hi ? "side" : "wside"}`) + p(poly(ringAt(P, ring, z1)), `fo ${hi ? "y" : "w"}`) + p(d, "sil nf");
}
export function cyl(P, x, y, R, z0, z1, o = {}) {
  const ring = move(circ(R, 72), x, y), b = o.b ?? 3.5;
  return solid2(P, ring, z0, z1, o.c) + (o.flat ? "" : p(open(ringAt(P, run(move(circ(R - b, 72), x, y), P.front), z1)), `nf ${o.c === "hi" ? "cr" : "lo"}`));
}
/** A solid of revolution from a profile of [radius, height] steps: cups, bells, pawns, bulbs, rockets. */
export function lathe(P, x, y, prof0, o = {}) {
  const pts = [], prof = o.soft ? soften(prof0) : prof0;
  for (let i = 0; i < prof.length - 1; i++) {
    const [r0, z0] = prof[i], [r1, z1] = prof[i + 1];
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(z1 - z0), Math.abs(r1 - r0)) * P.s / 1.6));
    for (let k = i ? 1 : 0; k <= n; k++) pts.push([lerp(r0, r1, k / n), lerp(z0, z1, k / n)]);
  }
  const all = pts.filter((q) => q[0] > 0.2).map(([r, z]) => { const [cx, cy] = P(x, y, z); return `<ellipse cx="${r2(cx)}" cy="${r2(cy)}" rx="${r2(r * Math.SQRT2 * P.s)}" ry="${r2(r * Math.SQRT2 * P.s * (o.k ?? 0.5))}"/>`; }).join("");
  return `<g class="edge${o.c ? ` ${o.c}` : ""}">${all}</g><g class="body round${o.c ? ` ${o.c}` : ""}">${all}</g>`;
}
function soften(q) {
  const out = [q[0]];
  for (let i = 0; i < q.length - 1; i++) {
    const a = q[i - 1] || q[i], b = q[i], c = q[i + 1], e = q[i + 2] || c;
    for (let k = 1; k <= 8; k++) { const t = k / 8, h = [0, 1].map((n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - e[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + e[n]) * t ** 3)); out.push([Math.max(0.3, h[0]), h[1]]); }
  }
  return out;
}
export function ball(P, x, y, z, R, o = {}) {
  const [cx, cy] = P(x, y, z), r = R * Math.SQRT2 * P.s;
  const a = Array.from({ length: 9 }, (_, i) => { const t = 3.5 + (i / 8) * 0.95; return [cx + r * 0.7 * Math.cos(t), cy + r * 0.7 * Math.sin(t)]; });
  return `<circle class="${sil(o.c)}" cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(r)}"/>` + (o.flat ? "" : p(open(a), "nf lo"));
}
/** A bent bar through 3D points: handles, cables, stands. */
export function tube(P, pts, w, o = {}) {
  const d = o.smooth ? smooth(pts.map((q) => P(...q))) : open(pts.map((q) => P(...q)));
  return `<path class="tube-e" d="${d}" style="stroke-width:${r2(w * P.s + 5)}"/><path class="tube-b${o.c ? ` ${o.c}` : ""}" d="${d}" style="stroke-width:${r2(w * P.s)}"/>`;
}
function smooth(q) {
  let d = `M${r2(q[0][0])} ${r2(q[0][1])}`;
  for (let i = 0; i < q.length - 1; i++) {
    const a = q[i - 1] || q[i], b = q[i], c = q[i + 1], e = q[i + 2] || c;
    d += `C${[b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, c[0], c[1]].map(r2).join(" ")}`;
  }
  return d;
}

// A flat shape lives in (u, v): u to the reader's right, v up. face "y" looks down-left, "x" looks down-right, "z" lies flat.
const spot = (face, x, y, z) => face === "y" ? (P, u, v, t) => P(x + u, y + t, z + v) : face === "x" ? (P, u, v, t) => P(x + t, y - u, z + v) : (P, u, v, t) => P(x + u, y - v, z + t);

/** Any outline pushed back into a solid: signs, hearts, gears, bubbles. Holes are fine. */
export function sweep(P, shapes, o = {}) {
  const { face = "y", x = 0, y = 0, z = 0, d = 18, b = 3 } = o;
  const f = spot(face, x, y, z), id = `s${++ids}`;
  const base = shapes.map((s) => poly(s.map(([u, v]) => f(P, u, v, 0)))).join("");
  const a = f(P, 0, 0, 0), e = f(P, 0, 0, d), dx = e[0] - a[0], dy = e[1] - a[1], n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 1.5));
  const all = Array.from({ length: n + 1 }, (_, i) => `<use href="#${id}" x="${r2(dx * i / n)}" y="${r2(dy * i / n)}"/>`).join("");
  const c = o.c ? ` ${o.c}` : "";
  const face1 = `<g transform="translate(${r2(dx)} ${r2(dy)})" clip-path="url(#${id}c)"><use href="#${id}" class="cr-f${c}"/>${o.c === "hi" ? "" : `<use href="#${id}" class="cr-a" style="stroke-width:${r2(b * 2 * P.s + 3.6)}"/><use href="#${id}" class="cr-b" style="stroke-width:${r2(b * 2 * P.s)}"/>`}</g>`;
  return `<defs><path id="${id}" d="${base}"/><clipPath id="${id}c"><use href="#${id}"/></clipPath></defs><g class="edge${c}">${all}</g><g class="body${c}">${all}</g>${o.flat ? "" : face1}`;
}
export const glyph = (P, ch, o = {}) => { const h = o.h ?? 150; return sweep(P, GLYPHS[ch].map((k) => k.map(([x, y]) => [x * h, y * h])), { d: h * 0.22, b: 4, ...o }); };
export const glyphW = (ch, h = 150) => Math.max(...GLYPHS[ch].flat().map((q) => q[0])) * h;

/** An upright rounded panel, w wide and h high, d deep. */
export function panel(P, o) {
  const { face = "y", x = 0, y = 0, z = 0, w, h, d = 14, r = 12, b = 4, n = 8 } = o, f = spot(face, x, y, z);
  const O = rrect(0, 0, w, h, r, n), I = rrect(b, b, w - b, h - b, Math.max(0.5, r - b), n);
  const out = poly(hull(O.map((q) => f(P, q.u, q.v, 0)).concat(O.map((q) => f(P, q.u, q.v, d)))));
  const hi = o.c === "hi";
  return p(out, `fo ${hi ? "side" : "wside"}`) + p(poly(O.map((q) => f(P, q.u, q.v, d))), `fo ${hi ? "y" : "w"}`) + p(out, "sil nf") + (o.flat ? "" : p(poly(I.map((q) => f(P, q.u, q.v, d))), `nf ${hi ? "cr" : "lo"}`));
}
/** Draws flat art on a panel's face. The art's units are the panel's own: (0, 0) is its top left, v runs down. */
export function on(P, o, art) {
  const { face = "y", x = 0, y = 0, z = 0, h, d = 14 } = o, f = spot(face, x, y, z);
  const a = f(P, 0, h, d), u = f(P, 1, h, d), v = f(P, 0, h - 1, d);
  return `<g transform="matrix(${[u[0] - a[0], u[1] - a[1], v[0] - a[0], v[1] - a[1], a[0], a[1]].map((n) => Math.round(n * 1e4) / 1e4).join(" ")})">${art}</g>`;
}
/** Draws flat art lying on a top at height z: u along +x, v along +y. */
export function onTop(P, x, y, z, art) {
  const a = P(x, y, z), u = P(x + 1, y, z), v = P(x, y + 1, z);
  return `<g transform="matrix(${[u[0] - a[0], u[1] - a[1], v[0] - a[0], v[1] - a[1], a[0], a[1]].map((n) => Math.round(n * 1e4) / 1e4).join(" ")})">${art}</g>`;
}

// ─── Flat art for faces ──────────────────────────────────────────────────────────────────────────────────────────

export const R = (x, y, w, h, r = 3, c = "fo g") => `<rect class="${c}" x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" rx="${r2(Math.min(r, h / 2, w / 2))}"/>`;
export const O = (x, y, r, c = "fo g") => `<circle class="${c}" cx="${r2(x)}" cy="${r2(y)}" r="${r2(r)}"/>`;
export const D = (d, c = "nf") => `<path class="${c}" d="${d}"/>`;
const HEART = "M12 20.7C5.2 15.2 2.4 12 2.4 8.3A5 5 0 0 1 7.4 3.3c2 0 3.6 1 4.6 2.7 1-1.7 2.6-2.7 4.6-2.7a5 5 0 0 1 5 5c0 3.7-2.8 6.9-9.6 12.4z";
const STAR = "M12 2.6l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.6l-5.9 3.2 1.2-6.6L2.5 9.6l6.6-.9z";
export const icon = (d, x, y, s, c = "fo y") => `<g transform="translate(${r2(x)} ${r2(y)}) scale(${r2(s / 24)})"><path class="${c}" d="${d}"/></g>`;
export const heartArt = (x, y, s, c) => icon(HEART, x, y, s, c);
export const starArt = (x, y, s, c) => icon(STAR, x, y, s, c);
export const playArt = (x, y, s, c = "fo ink") => icon("M7.2 4.4v15.2c0 .9 1 1.4 1.7.9l11.2-7.6c.7-.5.7-1.4 0-1.9L8.9 3.5c-.7-.5-1.7 0-1.7.9z", x, y, s, c);
export const tickArt = (x, y, s, c = "nf tick") => icon("M4.5 12.8l5 5L19.5 7", x, y, s, c);
/** A picture stand-in: a sun over two hills. */
export const pic = (x, y, w, h, o = {}) => {
  const id = `p${++ids}`, r = o.r ?? 6;
  return `<defs><clipPath id="${id}"><rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" rx="${r}"/></clipPath></defs>${R(x, y, w, h, r, `fo ${o.c || "g2"}`)}<g clip-path="url(#${id})">` +
    O(x + w * 0.7, y + h * 0.32, Math.min(w, h) * 0.13, `fo ${o.sun || "y"}`) + D(`M${r2(x - 4)} ${r2(y + h)}L${r2(x + w * 0.32)} ${r2(y + h * 0.48)}L${r2(x + w * 0.56)} ${r2(y + h * 0.8)}L${r2(x + w * 0.72)} ${r2(y + h * 0.6)}L${r2(x + w + 6)} ${r2(y + h)}Z`, "") + "</g>" + R(x, y, w, h, r, "nf");
};

/** What a screen shows, in a box w wide and h high. */
export const VIEW = {
  post: (w, h) => O(w * 0.13, w * 0.13, w * 0.07, "fo y") + R(w * 0.25, w * 0.085, w * 0.38, w * 0.05) + R(w * 0.25, w * 0.155, w * 0.24, w * 0.04, 3, "fo g3") + pic(w * 0.06, w * 0.27, w * 0.88, h - w * 0.72, { r: w * 0.06 }) + heartArt(w * 0.07, h - w * 0.38, w * 0.14, "fo ink") + R(w * 0.27, h - w * 0.33, w * 0.3, w * 0.05) + R(w * 0.07, h - w * 0.17, w * 0.7, w * 0.045, 3, "fo g3"),
  reel: (w, h) => pic(w * 0.05, w * 0.05, w * 0.9, h - w * 0.1, { r: w * 0.1, sun: "g3" }) + O(w / 2, h * 0.46, w * 0.2, "sil hi") + playArt(w / 2 - w * 0.1, h * 0.46 - w * 0.115, w * 0.23) + heartArt(w * 0.76, h - w * 0.62, w * 0.14, "fo ink") + R(w * 0.13, h - w * 0.22, w * 0.42, w * 0.05, 3, "fo ink"),
  chat: (w, h) => { const b = (x, y, ww, c) => R(x, y, ww, w * 0.17, w * 0.07, c); return O(w * 0.13, w * 0.13, w * 0.07, "fo g") + R(w * 0.25, w * 0.105, w * 0.34, w * 0.05) + b(w * 0.07, h * 0.24, w * 0.56, "") + b(w * 0.37, h * 0.39, w * 0.56, "sil hi") + b(w * 0.07, h * 0.54, w * 0.44, "") + b(w * 0.45, h * 0.69, w * 0.48, "sil hi") + R(w * 0.07, h - w * 0.2, w * 0.86, w * 0.12, w * 0.06, "nf lo"); },
  grid: (w, h) => { let s = O(w * 0.18, w * 0.17, w * 0.1, "sil hi") + R(w * 0.36, w * 0.09, w * 0.4, w * 0.055) + R(w * 0.36, w * 0.18, w * 0.27, w * 0.045, 3, "fo g3"); const c = w * 0.27, n = Math.floor((h - w * 0.36) / (c + w * 0.035)); for (let j = 0; j < n; j++) for (let i = 0; i < 3; i++) s += R(w * 0.06 + i * (c + w * 0.035), w * 0.36 + j * (c + w * 0.035), c, c, w * 0.03, (i + j * 3) === 4 ? "sil hi" : (i + j) % 2 ? "fo g2" : "fo g3"); return s; },
  profile: (w, h) => R(w * 0.05, w * 0.05, w * 0.9, h * 0.2, w * 0.05, "fo g2") + O(w * 0.5, h * 0.27, w * 0.17, "sil hi") + R(w * 0.27, h * 0.41, w * 0.46, w * 0.06, 3, "fo ink") + R(w * 0.2, h * 0.48, w * 0.6, w * 0.045, 3, "fo g3") + R(w * 0.14, h * 0.56, w * 0.72, w * 0.14, w * 0.07, "") + [0, 1, 2].map((i) => R(w * (0.07 + i * 0.3), h * 0.68, w * 0.26, h * 0.24, w * 0.03, "fo g2")).join(""),
  links: (w, h) => O(w * 0.5, w * 0.24, w * 0.14, "sil hi") + R(w * 0.3, w * 0.45, w * 0.4, w * 0.055, 3, "fo ink") + [0, 1, 2, 3].slice(0, Math.floor((h - w * 0.62) / (w * 0.27))).map((i) => R(w * 0.1, w * 0.62 + i * w * 0.27, w * 0.8, w * 0.2, w * 0.1, i === 1 ? "sil hi" : "")).join(""),
  like: (w, h) => pic(w * 0.06, w * 0.06, w * 0.88, h * 0.62, { r: w * 0.07, sun: "g3" }) + heartArt(w * 0.28, h * 0.22, w * 0.44, "sil hi") + R(w * 0.08, h * 0.75, w * 0.6, w * 0.06) + R(w * 0.08, h * 0.83, w * 0.4, w * 0.05, 3, "fo g3"),
  chart: (w, h) => { const v = [0.3, 0.42, 0.36, 0.58, 0.72, 0.9]; return R(w * 0.06, h * 0.09, w * 0.3, h * 0.06) + v.map((k, i) => R(w * (0.08 + i * 0.148), h * 0.9 - h * 0.66 * k, w * 0.1, h * 0.66 * k, 3, i === 5 ? "sil hi" : "fo g2")).join("") + D(`M${w * 0.05} ${h * 0.91}H${w * 0.95}`, "nf lo"); },
  trend: (w, h) => D(`M${w * 0.07} ${h * 0.78}L${w * 0.26} ${h * 0.6}L${w * 0.42} ${h * 0.68}L${w * 0.62} ${h * 0.4}L${w * 0.76} ${h * 0.46}L${w * 0.92} ${h * 0.18}V${h * 0.9}H${w * 0.07}Z`, "fo ys") + [0.3, 0.5, 0.7, 0.9].map((k) => D(`M${w * 0.07} ${h * k}H${w * 0.93}`, "nf lo")).join("") + D(`M${w * 0.07} ${h * 0.78}L${w * 0.26} ${h * 0.6}L${w * 0.42} ${h * 0.68}L${w * 0.62} ${h * 0.4}L${w * 0.76} ${h * 0.46}L${w * 0.92} ${h * 0.18}`, "nf hot") + O(w * 0.92, h * 0.18, w * 0.034, "sil hi"),
  week: (w, h) => { let s = R(w * 0.05, h * 0.07, w * 0.26, h * 0.07, 3, "fo ink"); for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) s += R(w * (0.05 + i * 0.153), h * (0.22 + j * 0.185), w * 0.135, h * 0.155, w * 0.02, i === 3 && j === 1 ? "sil hi" : (i * 3 + j * 5) % 4 === 0 ? "fo g" : "fo g3"); return s; },
  doc: (w, h) => R(w * 0.09, h * 0.09, w * 0.62, h * 0.055, 3, "fo ink") + pic(w * 0.09, h * 0.2, w * 0.82, h * 0.3, { r: w * 0.03 }) + [0, 1, 2, 3, 4].map((i) => R(w * 0.09, h * (0.57 + i * 0.075), w * [0.82, 0.76, 0.8, 0.7, 0.44][i], h * 0.028, 3, i === 2 ? "fo y" : "fo g")).join(""),
  text: (w, h) => [0, 1, 2, 3, 4, 5].map((i) => R(w * 0.1, h * (0.13 + i * 0.13), w * [0.5, 0.8, 0.74, 0.8, 0.6, 0.36][i], h * 0.05, 4, i ? (i === 3 ? "fo y" : "fo g") : "fo ink")).join(""),
  list: (w, h) => [0, 1, 2, 3].map((i) => R(w * 0.1, h * (0.12 + i * 0.205), w * 0.14, w * 0.14, w * 0.03, i === 1 ? "sil hi" : "") + (i < 2 ? tickArt(w * 0.115, h * (0.12 + i * 0.205) + w * 0.015, w * 0.11) : "") + R(w * 0.33, h * (0.12 + i * 0.205) + w * 0.02, w * [0.5, 0.42, 0.54, 0.36][i], w * 0.045) + R(w * 0.33, h * (0.12 + i * 0.205) + w * 0.09, w * [0.3, 0.36, 0.26, 0.3][i], w * 0.035, 3, "fo g3")).join(""),
  rows: (w, h) => [0, 1, 2, 3].map((i) => R(w * 0.05, h * (0.08 + i * 0.225), w * 0.9, h * 0.185, w * 0.03, i === 1 ? "sil hi" : "nf lo") + O(w * 0.13, h * (0.1725 + i * 0.225), h * 0.055, i === 1 ? "fo ink" : "fo g") + R(w * 0.21, h * (0.135 + i * 0.225), w * 0.34, h * 0.035, 3, i === 1 ? "fo ink" : "fo g") + R(w * 0.21, h * (0.19 + i * 0.225), w * 0.5, h * 0.03, 3, i === 1 ? "fo yd" : "fo g3")).join(""),
  code: (w, h) => [[0.08, 0.3, "y"], [0.16, 0.42, "g"], [0.16, 0.3, "g"], [0.24, 0.46, "ink"], [0.16, 0.24, "g"], [0.08, 0.16, "y"]].map(([x, ww, c], i) => R(w * x, h * (0.13 + i * 0.135), w * ww, h * 0.055, 4, `fo ${c}`)).join(""),
  prompt: (w, h) => R(w * 0.07, h * 0.12, w * 0.6, h * 0.07, 4, "fo g") + R(w * 0.07, h * 0.25, w * 0.74, h * 0.07, 4, "fo g3") + R(w * 0.07, h * 0.38, w * 0.46, h * 0.07, 4, "fo g3") + R(w * 0.07, h * 0.62, w * 0.86, h * 0.24, h * 0.06, "") + R(w * 0.12, h * 0.71, w * 0.4, h * 0.06, 4, "fo ink") + O(w * 0.855, h * 0.74, h * 0.075, "sil hi"),
  settings: (w, h) => [0, 1, 2, 3].map((i) => R(w * 0.08, h * (0.13 + i * 0.21), w * [0.42, 0.34, 0.46, 0.3][i], h * 0.06) + R(w * 0.7, h * (0.105 + i * 0.21), w * 0.2, h * 0.11, h * 0.055, i === 1 ? "sil hi" : "") + O(w * (i === 1 ? 0.845 : 0.755), h * (0.16 + i * 0.21), h * 0.035, i === 1 ? "fo ink" : "fo g")).join(""),
};

// ─── Logos ───────────────────────────────────────────────────────────────────────────────────────────────────────

export let logoArt = () => "";
export const useLogos = (f) => { logoArt = f; };
/** A logo on a thick white tile, standing up. */
export function stand(P, kind, o = {}) {
  const w = o.w ?? 120, q = { face: "y", d: w * 0.2, r: w * 0.23, b: w * 0.035, ...o, w, h: w };
  if (!("x" in o) && !("y" in o)) { q.x = q.face === "y" ? -w / 2 : -q.d / 2; q.y = q.face === "y" ? -q.d / 2 : w / 2; }
  return panel(P, q) + on(P, q, logoArt(kind, w, o));
}
/** A logo on a thick white tile, lying down. */
export function flat(P, kind, o = {}) {
  const w = o.w ?? 120, h = o.h ?? w * 0.2, z = o.z ?? 0;
  return box(P, -w / 2, -w / 2, w / 2, w / 2, z, z + h, { r: w * 0.23, b: w * 0.035, c: o.c }) + onTop(P, -w / 2, -w / 2, z + h, logoArt(kind, w, o));
}

// ─── Objects ─────────────────────────────────────────────────────────────────────────────────────────────────────

const arc = (cx, cy, r, a0, a1, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const t = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; });
const bez = (a, b, c, d, n = 14) => Array.from({ length: n }, (_, i) => { const t = (i + 1) / n, w = 1 - t; return [0, 1].map((k) => w ** 3 * a[k] + 3 * w * w * t * b[k] + 3 * w * t * t * c[k] + t ** 3 * d[k]); });
const round = (pts, r) => fillet(pts, pts.map((_, i) => (Array.isArray(r) ? r[i] : r)), 6);
const ringU = (q) => q.map((k) => [k.u, k.v]);
const heartPts = (s) => { const k = s / 24, m = (x, y) => [(x - 12) * k, (21 - y) * k]; return [m(12, 20.7), ...bez(m(12, 20.7), m(5.2, 15.2), m(2.4, 12), m(2.4, 8.3)), ...bez(m(2.4, 8.3), m(2.4, 5.4), m(4.6, 3.3), m(7.4, 3.3)), ...bez(m(7.4, 3.3), m(9.4, 3.3), m(11, 4.3), m(12, 6)), ...bez(m(12, 6), m(13, 4.3), m(14.6, 3.3), m(16.6, 3.3)), ...bez(m(16.6, 3.3), m(19.4, 3.3), m(21.6, 5.4), m(21.6, 8.3)), ...bez(m(21.6, 8.3), m(21.6, 12), m(18.8, 15.2), m(12, 20.7)).slice(0, -1)]; };
const starPts = (R0, r1 = 0.46) => round(Array.from({ length: 10 }, (_, i) => { const a = (90 + i * 36) * Math.PI / 180, r = i % 2 ? R0 * r1 : R0; return [r * Math.cos(a), R0 * 0.82 + r * Math.sin(a)]; }), R0 * 0.12);

export const OBJ = {
  /** An upright phone. view: what it shows; net: a logo in its place. */
  phone(P, o = {}) {
    const w = 118, h = 236, d = 15, q = { face: o.face || "x", w, h, d, r: 22, b: 7 };
    q.x = q.face === "y" ? -w / 2 : -d / 2; q.y = q.face === "y" ? -d / 2 : w / 2;
    return panel(P, { ...q, c: o.c }) + on(P, q, `<g transform="translate(11 17)">${VIEW[o.view || "post"](w - 22, h - 34)}</g>` + R(w / 2 - 15, 11, 30, 5, 3, "fo g"));
  },
  /** An app window standing up. */
  screen(P, o = {}) {
    const w = o.w ?? 250, h = o.h ?? 172, d = 13, q = { face: o.face || "x", w, h, d, r: 14, b: 4 };
    q.x = q.face === "y" ? -w / 2 : -d / 2; q.y = q.face === "y" ? -d / 2 : w / 2;
    return panel(P, q) + on(P, q, [0, 1, 2].map((i) => O(15 + i * 11, 14, 3.4, i ? "fo g" : "fo y")).join("") + D(`M4 25H${w - 4}`, "nf lo") + `<g transform="translate(8 30)">${VIEW[o.view || "week"](w - 16, h - 38)}</g>`);
  },
  /** A monitor on a foot. */
  monitor(P, o = {}) { return cyl(P, 0, 0, 44, 0, 8) + box(P, -6, -12, 6, 12, 8, 50, { r: 5, flat: true }) + OBJ.screen(sub(P, 0, 0, 44), { w: 264, h: 178, ...o }); },
  /** A desk calendar lying flat. nets: logos on booked days. */
  calendar(P, o = {}) {
    const nx = o.nx ?? 7, ny = o.ny ?? 4, c = 46, k = 39, W2 = nx * c / 2, H2 = ny * c / 2, rnd = o.rnd || (() => 0.5);
    let s = box(P, -W2 - 13, -H2 - 42, W2 + 13, H2 + 13, 0, 13, { r: 16 });
    s += onTop(P, -W2, -H2 - 28, 13, R(4, 0, 74, 9, 5, "fo ink") + R(nx * c - 48, 0, 18, 9, 5, "fo g") + R(nx * c - 24, 0, 18, 9, 5, "fo g"));
    const cells = [];
    const nets = [...(o.nets || [])], hi = o.hi ?? 1 + Math.floor(nx / 2) + nx * 1;
    const slots = o.slots || [2, nx + 1, nx * 2 - 1, nx * 2 + 3, nx * 3 + 1, nx * 3 + 5, 5, nx * 2 + 6].filter((i) => i !== hi && i < nx * ny);
    const booked = new Map(nets.map((n, i) => [slots[i % slots.length], n]));
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) cells.push([i, j, j * nx + i]);
    cells.sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]));
    for (const [i, j, n] of cells) {
      const x = -W2 + i * c + (c - k) / 2, y = -H2 + j * c + (c - k) / 2, net = booked.get(n), lift = n === hi ? 44 : net ? 17 : rnd() < 0.2 ? 9 : 3;
      s += box(P, x, y, x + k, y + k, 13, 13 + lift, { r: 9, b: 2.6, c: n === hi ? "hi" : "", flat: lift < 4 });
      if (net) s += onTop(P, x, y, 13 + lift, logoArt(net, k, { pad: 0.6 }));
      else if (n === hi && !o.bare) s += onTop(P, x, y, 13 + lift, o.hiArt || tickArt(k * 0.24, k * 0.24, k * 0.52));
    }
    return s;
  },
  clock(P, o = {}) {
    const R0 = 88, q = { face: o.face || "y", w: R0 * 2, h: R0 * 2, d: 30, r: R0, b: 8, n: 22, z: 14 };
    q.x = q.face === "y" ? -R0 : -15; q.y = q.face === "y" ? -15 : R0;
    const h = o.h ?? 9, m = o.m ?? 0, ha = ((h % 12) / 12 + m / 720) * 2 * Math.PI, ma = m / 60 * 2 * Math.PI, c = R0;
    const feet = q.face === "y" ? [[-52, 0], [52, 0]] : [[0, 52], [0, -52]];
    return feet.map(([x, y]) => lathe(P, x, y, [[13, 0], [9, 26]])).join("") + panel(P, { ...q, c: "hi" }) +
      on(P, q, O(c, c, R0 - 15, "sil") + Array.from({ length: 12 }, (_, i) => { const a = i / 12 * 2 * Math.PI, r = R0 - 25; return O(c + r * Math.sin(a), c - r * Math.cos(a), i % 3 ? 2 : 3.6, i % 3 ? "fo g" : "fo ink"); }).join("") + D(`M${c} ${c}L${r2(c + 34 * Math.sin(ha))} ${r2(c - 34 * Math.cos(ha))}`, "nf thick") + D(`M${c} ${c}L${r2(c + 52 * Math.sin(ma))} ${r2(c - 52 * Math.cos(ma))}`, "nf thick") + O(c, c, 5, "fo ink"));
  },
  envelope(P, o = {}) {
    const w = 206, h = 136, q = { face: o.face || "y", w, h, d: 16, r: 12, b: 5 };
    q.x = q.face === "y" ? -w / 2 : -8; q.y = q.face === "y" ? -8 : w / 2;
    return panel(P, q) + on(P, q, D(`M6 ${h - 8}L${w * 0.4} ${h * 0.5}M${w - 6} ${h - 8}L${w * 0.6} ${h * 0.5}`, "nf lo") + D(`M6 9L${w / 2 - 9} ${h * 0.58}Q${w / 2} ${h * 0.64} ${w / 2 + 9} ${h * 0.58}L${w - 6} 9`, "") + O(w - 20, 18, 21, "sil hi") + O(w - 20, 18, 6, "fo ink"));
  },
  megaphone(P) {
    const ring = (x, R0, z) => Array.from({ length: 48 }, (_, i) => { const a = i / 48 * 2 * Math.PI; return P(x, R0 * Math.cos(a), z + R0 * Math.sin(a)); });
    const z = 92;
    return tube(P, [[-44, 4, z - 12], [-36, 4, 22]], 24) + p(poly(hull(ring(-92, 25, z).concat(ring(-50, 27, z)))), "sil") + p(poly(hull(ring(-50, 28, z).concat(ring(62, 78, z)))), "sil hi") + p(poly(ring(66, 78, z)), "sil") + p(poly(ring(66, 66, z)), "nf lo") + p(poly(ring(30, 18, z)), "fo ink") + ball(P, 44, 0, z, 9, { flat: true }) +
      [0, 1, 2].map((k) => { const c = P(66, 0, z); return p(open(Array.from({ length: 17 }, (_, i) => { const t = -0.72 + 1.12 * i / 16, r = 108 * P.s + k * 26 * P.s; return [c[0] + r * Math.cos(t), c[1] + r * Math.sin(t) * 0.98]; })), "nf thick"); }).join("");
  },
  mic(P) {
    return cyl(P, 0, 0, 56, 0, 12) + tube(P, [[0, 0, 12], [0, 0, 78]], 13) + lathe(P, 0, 0, [[20, 74], [38, 88], [42, 104]]) + lathe(P, 0, 0, [[42, 104], [42, 172], [39, 190], [30, 205], [16, 213], [3, 216]], { c: "hi", soft: true }) + [118, 134, 150, 166].map((z) => p(open(ringAt(P, run(circ(42, 72), P.front), z)), "nf")).join("");
  },
  /** A thick play button standing up. */
  play(P, o = {}) {
    const w = 218, h = 154, q = { face: o.face || "y", w, h, d: 30, r: 40, b: 6, n: 12 };
    q.x = q.face === "y" ? -w / 2 : -15; q.y = q.face === "y" ? -15 : w / 2;
    return panel(P, { ...q, c: "hi" }) + on(P, q, playArt(w / 2 - 33, h / 2 - 38, 76, ""));
  },
  /** A film slate, open. */
  slate(P, o = {}) {
    const w = 206, h = 128, q = { face: o.face || "y", w, h, d: 16, r: 10, b: 5 };
    q.x = q.face === "y" ? -w / 2 : -8; q.y = q.face === "y" ? -8 : w / 2;
    const bar = [[0, 0], [w, 0], [w, 30], [0, 30]].map(([u, v]) => { const a = 0.24; return [u * Math.cos(a) - v * Math.sin(a), h + 3 + u * Math.sin(a) + v * Math.cos(a)]; });
    const st = [0.1, 0.34, 0.58, 0.82].map((k) => [[k * w, 4], [(k + 0.11) * w, 4], [(k + 0.03) * w, 26], [(k - 0.08) * w, 26]].map(([u, v]) => { const a = 0.24; return [Math.max(4, u) * Math.cos(a) - v * Math.sin(a), h + 3 + Math.max(4, u) * Math.sin(a) + v * Math.cos(a)]; }));
    return panel(P, q) + on(P, q, R(14, 16, 80, 9, 4, "fo ink") + R(14, 36, 52, 7, 4) + R(14, 98, 66, 7, 4) + O(w - 58, h / 2 + 4, 33, "sil hi") + playArt(w - 75, h / 2 - 15, 38)) + sweep(P, [round(bar, 6)], { ...q, b: 3 }) + st.map((s) => p(poly(s.map(([u, v]) => q.face === "y" ? P(q.x + u, q.y + 16, v) : P(q.x + 16, q.y - u, v))), "fo ink")).join("");
  },
  camera(P) {
    const f = { face: "y", x: -86, y: -30, w: 172, h: 112, d: 60, r: 20, b: 6 }, c = { face: "y", x: -46, y: 28, z: 8, w: 92, h: 92, r: 46, n: 20, b: 7 };
    return box(P, -42, -22, 2, 18, 104, 128, { r: 8 }) + cyl(P, 54, -4, 15, 108, 124, { c: "hi" }) + panel(P, f) + on(P, f, R(134, 16, 24, 14, 5, "")) + panel(P, { ...c, d: 42 }) + on(P, { ...c, d: 42 }, O(46, 46, 30, "sil hi") + O(46, 46, 14, "fo ink") + O(40, 39, 5, "fo w"));
  },
  clipboard(P, o = {}) {
    const w = 158, h = 210, q = { face: o.face || "y", w, h, d: 14, r: 15, b: 6 };
    q.x = q.face === "y" ? -w / 2 : -7; q.y = q.face === "y" ? -7 : w / 2;
    return panel(P, q) + on(P, q, `<g transform="translate(14 26)">${VIEW[o.view || "list"](w - 28, h - 36)}</g>`) + panel(P, { ...q, x: q.x + (q.face === "y" ? w / 2 - 30 : 0), y: q.y - (q.face === "y" ? 0 : w / 2 - 30), z: h - 12, w: 60, h: 24, d: 22, r: 8, b: 3 });
  },
  /** A sheet of paper standing, or a stack of them. */
  page(P, o = {}) {
    const w = o.w ?? 152, h = o.h ?? 204, n = o.n ?? 1, f = o.face || "y"; let s = "";
    for (let i = n - 1; i >= 0; i--) { const q = { face: f, w, h, d: 8, r: 10, b: 4, x: (f === "y" ? -w / 2 : 0) - (f === "x" ? i * 22 : i * 4), y: (f === "y" ? 0 : w / 2) - (f === "y" ? i * 22 : i * -4) }; s += panel(P, q) + (i ? "" : on(P, q, VIEW[o.view || "doc"](w, h))); }
    return s;
  },
  card(P, o = {}) {
    const w = o.w ?? 168, h = o.h ?? 196, q = { face: o.face || "x", w, h, d: 12, r: 16, b: 5 };
    q.x = q.face === "y" ? -w / 2 : -6; q.y = q.face === "y" ? -6 : w / 2;
    return panel(P, { ...q, c: o.c }) + on(P, q, VIEW[o.view || "post"](w, h));
  },
  gear(P, o = {}) {
    const n = 9, Ro = o.R ?? 74, pts = [];
    for (let i = 0; i < n; i++) { const a = i / n * 360, w = 360 / n; for (const [t, r] of [[0, Ro * 0.79], [0.16, Ro * 0.79], [0.26, Ro], [0.6, Ro], [0.7, Ro * 0.79]]) { const k = (a + t * w) * Math.PI / 180; pts.push([r * Math.cos(k), r * Math.sin(k)]); } }
    const up = o.face && o.face !== "z", v = up ? Ro : 0;
    return sweep(P, [round(pts, 5).map(([a, b]) => [a, b + v]), arc(0, v, Ro * 0.34, 360, 0, 40)], { d: 28, b: 4, c: "hi", face: "z", ...o });
  },
  /** People as pawns. */
  people(P, o = {}) {
    const n = o.n ?? 3, one = (x, y, k, c) => lathe(P, x, y, [[34 * k, 0], [34 * k, 8 * k], [27 * k, 20 * k], [17 * k, 70 * k], [15 * k, 82 * k]], { c }) + p(open(ringAt(P, run(move(circ(30 * k, 60), x, y), P.front), 9 * k)), "nf lo") + ball(P, x, y, 106 * k, 25 * k, { c });
    const at1 = { 1: [[0, 0]], 2: [[-38, 38], [38, -38]], 3: [[-64, 40], [40, -64], [24, 24]], 4: [[-20, -20], [-86, 46], [46, -86], [24, 24]], 5: [[-70, -6], [-6, -70], [-96, 76], [76, -96], [22, 22]] }[n];
    return at1.map(([x, y], i) => one(x, y, 1, i === at1.length - 1 ? "hi" : "")).join("");
  },
  bubble(P, o = {}) {
    const w = o.w ?? 178, h = o.h ?? 116, t = 30, l = o.left !== false, f = o.face || "y";
    const pts = round(l ? [[0, t], [30, t], [22, 0], [66, t], [w, t], [w, t + h], [0, t + h]] : [[0, t], [w - 66, t], [w - 22, 0], [w - 30, t], [w, t], [w, t + h], [0, t + h]], l ? [26, 4, 4, 4, 26, 26, 26] : [26, 4, 4, 4, 26, 26, 26]);
    const q = { face: f, x: o.x ?? (f === "y" ? -w / 2 : -8), y: o.y ?? (f === "y" ? -8 : w / 2), z: o.z ?? 0, d: 16, w, h: h + t };
    const art = { dots: () => [0, 1, 2].map((i) => O(w / 2 - 34 + i * 34, h / 2, 9, "fo ink")).join(""), lines: () => [0.74, 0.6, 0.4].map((k, i) => R(24, h * 0.24 + i * h * 0.22, (w - 48) * k / 0.74, 11, 6, o.c ? "fo yd" : "fo g")).join(""), heart: () => heartArt(w / 2 - 33, h / 2 - 34, 66, o.c ? "" : "sil hi"), star: () => [0, 1, 2].map((i) => starArt(w / 2 - 66 + i * 45, h / 2 - 21, 42, "sil hi")).join(""), logo: () => `<g transform="translate(${w / 2 - h / 2} 0)">${logoArt(o.logo, h, { pad: 0.6 })}</g>`, none: () => "" }[o.art || "dots"]();
    return sweep(P, [pts], { ...q, c: o.c }) + on(P, q, art);
  },
  heart: (P, o = {}) => sweep(P, [heartPts(o.R ?? 150)], { x: 0, y: -14, d: 28, b: 4, c: "hi", ...o }),
  star: (P, o = {}) => sweep(P, [starPts(o.R ?? 86)], { x: 0, y: -14, d: 28, b: 4, c: "hi", ...o }),
  /** Five stars in a row on a rail: a review. */
  stars(P, o = {}) {
    const n = 5, f = o.face || "x", g = 78; let s = f === "x" ? box(P, -26, -g * 2.5 - 6, 26, g * 2.5 + 6, 0, 14, { r: 14 }) : box(P, -g * 2.5 - 6, -26, g * 2.5 + 6, 26, 0, 14, { r: 14 });
    for (let i = n - 1; i >= 0; i--) { const k = f === "x" ? (i - 2) * g : (2 - i) * g; s += sweep(P, [starPts(39)], { face: f, x: f === "x" ? -9 : k, y: f === "x" ? -k : -9, z: 14, d: 18, b: 3, c: i < (o.full ?? 4) ? "hi" : "" }); }
    return s;
  },
  pin(P, o = {}) {
    const a = arc(0, 112, 56, 214, -34, 30);
    return `<ellipse class="nf lo" cx="${P(0, 0, 0)[0]}" cy="${P(0, 0, 0)[1]}" rx="${46 * P.s}" ry="${23 * P.s}"/>` + sweep(P, [[...a, ...bez(a[a.length - 1], [38, 62], [14, 30], [0, 0]), ...bez([0, 0], [-14, 30], [-38, 62], a[0]).slice(0, -1)], arc(0, 112, 22, 360, 0, 30)], { y: -11, d: 22, b: 4, c: "hi", ...o }) + on(P, { face: "y", x: 0, y: -11, d: 22, h: 200, ...o }, O(0, 88, 22, "sil"));
  },
  bulb(P) { return lathe(P, 0, 0, [[20, 0], [24, 5], [24, 40]]) + [12, 22, 32].map((z) => p(open(ringAt(P, run(circ(24, 60), P.front), z)), "nf")).join("") + lathe(P, 0, 0, [[25, 42], [28, 56], [44, 82], [56, 108], [59, 128], [54, 152], [40, 170], [22, 180], [4, 184]], { c: "hi", soft: true }) + tube(P, [[0, 0, 66], [-8, 8, 118], [0, 0, 104], [8, -8, 118], [0, 0, 66]].map(([x, y, z]) => [x * 1.6, y * 1.6, z]), 0.1); },
  rocket(P) {
    const fin = (x, y, f) => sweep(P, [round([[0, 0], [46, -34], [46, 12], [0, 62]], 6)], { face: f, x, y, z: 44, d: 12, b: 3 });
    return sweep(P, [round([[0, 0], [-46, -34], [-46, 12], [0, 62]], 6)], { face: "y", x: -34, y: -6, z: 44, d: 12, b: 3 }) + lathe(P, 0, 0, [[22, 14], [30, 34]], {}) + lathe(P, 0, 0, [[36, 34], [46, 80], [47, 122], [42, 160]], { soft: true }) + lathe(P, 0, 0, [[42, 160], [34, 186], [22, 208], [8, 226], [2, 230]], { c: "hi", soft: true }) + on(P, { face: "x", x: 33, y: 0, z: 0, h: 240, d: 0 }, "") + (() => { const q = P(34, 34, 128); return `<circle class="sil" cx="${q[0]}" cy="${q[1]}" r="${21 * P.s}"/><circle class="nf lo" cx="${q[0]}" cy="${q[1]}" r="${14 * P.s}"/>`; })() + fin(34, 6, "y") + [[-14, 14, 26], [0, 0, 40], [14, -14, 22]].map(([x, y, l]) => line(P, [[x, y, 4], [x, y, 4 - l]], "nf thick")).join("");
  },
  /** Steps going up to a flag. */
  stairs(P, o = {}) {
    const n = o.n ?? 4, w = 62; let s = "";
    for (let i = n - 1; i >= 0; i--) {
      const y = n * w / 2 - (i + 1) * w, top = 34 + i * 40, last = i === n - 1;
      s += box(P, -58, y, 58, y + w - 3, 0, top, { r: 9, c: last ? "hi" : "" });
      if (last && o.flag !== false) s += tube(P, [[0, y + w / 2, top], [0, y + w / 2, top + 118]], 5) + sweep(P, [round([[0, 0], [66, 22], [0, 46]], 5)], { face: "x", x: -4, y: y + w / 2 - 3, z: top + 70, d: 8, b: 2.5 });
    }
    return s;
  },
  /** Bars growing on a base. */
  bars(P, o = {}) {
    const v = o.v || [48, 74, 62, 104, 138, 186], w = 40, g = 14, n = v.length, L = n * w + (n - 1) * g, f = o.dir || "up";
    let s = box(P, -46, -L / 2 - 18, 46, L / 2 + 18, 0, 12, { r: 14 });
    for (let i = n - 1; i >= 0; i--) { const y = L / 2 - i * (w + g) - w; s += box(P, -22, y, 22, y + w, 12, 12 + v[i], { r: 8, c: i === (o.hi ?? n - 1) ? "hi" : "" }); }
    return s;
  },
  /** A funnel with marbles above and one that came through. */
  funnel(P, o = {}) {
    const zt = 210, m = [[-34, 14, 10], [30, -26, 14], [6, 34, 6], [-2, -8, 26], [44, 22, 8]];
    const [cx, cy] = P(0, 0, zt), rx = 104 * Math.SQRT2 * P.s;
    const id = `f${++ids}`;
    return ball(P, 0, 0, 18, 18, { c: "hi" }) + lathe(P, 0, 0, [[20, 58], [20, 92], [104, zt]]) + `<ellipse class="sil" cx="${cx}" cy="${cy}" rx="${rx}" ry="${rx / 2}"/><ellipse class="fo g3" cx="${cx}" cy="${cy}" rx="${rx - 9 * P.s}" ry="${rx / 2 - 5 * P.s}"/><defs><clipPath id="${id}"><path d="M${cx - rx} ${cy - 300}H${cx + rx}V${cy}A${rx} ${rx / 2} 0 0 1 ${cx - rx} ${cy}Z"/></clipPath></defs><g clip-path="url(#${id})">${m.map(([x, y, z], i) => ball(P, x, y, zt + z, 21, { c: i === 3 ? "hi" : "" })).join("")}</g>` + p(open(ringAt(P, run(circ(104, 96), P.front), zt)), "sil nf") + p(open(ringAt(P, run(circ(62, 96), P.front), 151)), "nf lo");
  },
  coins(P, o = {}) {
    const n = o.n || [3, 5, 8]; let s = "";
    n.forEach((k, i) => { const x = (i - (n.length - 1) / 2) * 74, y = -x; for (let j = 0; j < k; j++) s += cyl(P, x, y, 34, j * 15, j * 15 + 15, { c: i === (o.hi ?? n.length - 1) ? "hi" : "", flat: j < k - 1 }); });
    return s;
  },
  /** A price tag. */
  tag(P, o = {}) {
    const f = o.face || "y", q = { face: f, x: f === "y" ? -112 : -11, y: f === "y" ? -11 : 112, w: 224, h: 132, d: 22 };
    return tube(P, f === "y" ? [[-82, 0, 66], [-112, 0, 96], [-138, 0, 88], [-150, 0, 124]] : [[0, 82, 66], [0, 112, 96], [0, 138, 88], [0, 150, 124]], 4, { smooth: true }) + sweep(P, [round([[0, 66], [58, 0], [224, 0], [224, 132], [58, 132]], [10, 16, 18, 18, 16]), arc(38, 66, 12, 360, 0, 24)], { ...q, b: 4, c: "hi" }) + (o.sign === false ? "" : glyph(sub(P, 0, 0, 0), "$", { face: f, x: f === "y" ? -12 : 11, y: f === "y" ? 11 : 12, z: 25, h: 82, d: 12, b: 2.4 }));
  },
  house(P, o = {}) {
    const w = 150, h = 86, k = 66, d = 120, q = { face: "y", x: -w / 2, y: -d / 2, w, h: h + k, d };
    const slope = (a, b, c) => { const e = 12, t = 11, A = [a[0], a[1]], B = [b[0], b[1]]; const q4 = []; for (const [u, v] of [A, B]) for (const y of [-d / 2 - e, d / 2 + e]) for (const dz of [0, t]) q4.push(P(-w / 2 + u, y, v + dz)); return p(poly(hull(q4)), sil(c)); };
    return sweep(P, [[[0, 0], [w, 0], [w, h], [w / 2, h + k], [0, h]]], { ...q, b: 4 }) + slope([-13, h - 11], [w / 2 + 2, h + k], "hi") + slope([w / 2 - 2, h + k], [w + 13, h - 11], "hi") +
      on(P, q, R(w / 2 - 19, k + h - 62, 38, 62, 5, "") + O(w / 2 + 10, k + h - 30, 3, "fo ink") + O(w / 2, k - 4, 13, "")) + [[-34, 0], [22, 0]].map(([y]) => on(P, { face: "x", x: w / 2, y: y + 34, z: 30, h: 38, d: 0 }, R(0, 0, 32, 36, 4, "") + D("M16 0V36M0 18H32", "nf lo"))).join("");
  },
  shop(P, o = {}) {
    const w = 190, h = 128, d = 110, q = { face: "y", x: -w / 2, y: -d / 2, w, h, d }, n = 6, aw = (w + 16) / n;
    let s = box(P, -w / 2 - 10, -d / 2 - 6, w / 2 + 10, d / 2 + 34, 0, 8, { r: 10 }) + box(P, -w / 2, -d / 2, w / 2, d / 2, 8, h + 8, { r: 6 }) + on(P, { ...q, z: 8 }, R(16, h - 74, 92, 48, 5, "") + D(`M62 ${h - 74}V${h - 26}`, "nf lo") + R(126, h - 76, 44, 76, 5, "") + O(134, h - 36, 3, "fo ink"));
    for (let i = n - 1; i >= 0; i--) { const x0 = -w / 2 - 8 + i * aw, x1 = x0 + aw, c = i % 2 ? "" : "hi"; const lip = Array.from({ length: 13 }, (_, k) => { const t = k / 12; return P(lerp(x0, x1, t), d / 2 + 40, 78 - Math.sin(t * Math.PI) * 11); }); s += p(poly([P(x0, d / 2, h + 2), P(x1, d / 2, h + 2), P(x1, d / 2 + 40, 92), ...lip.reverse(), P(x0, d / 2 + 40, 92)]), sil(c)) + line(P, [[x0, d / 2 + 40, 92], [x1, d / 2 + 40, 92]], "nf"); }
    return s;
  },
  building(P, o = {}) {
    const w = 124, d = 104, h = 226; let s = box(P, -w / 2 - 14, -d / 2 - 14, w / 2 + 14, d / 2 + 14, 0, 10, { r: 10 }) + box(P, -w / 2, -d / 2, w / 2, d / 2, 10, h, { r: 6 }) + box(P, -26, -22, 22, 18, h, h + 18, { r: 5 });
    const art = (W3, n) => { let a = ""; for (let j = 0; j < 6; j++) for (let i = 0; i < n; i++) if (!(j === 5 && i === (n >> 1) && n === 3)) a += R(14 + i * ((W3 - 28 + 10) / n), 16 + j * 32, (W3 - 28 + 10) / n - 10, 19, 3, (i * 2 + j * 3) % 7 === 1 ? "sil hi" : "fo g3"); return a; };
    return s + on(P, { face: "y", x: -w / 2, y: 0, z: 10, h: h - 10, d: d / 2 }, art(w, 3) + R(w / 2 - 14, 174, 28, 42, 4, "")) + on(P, { face: "x", x: 0, y: d / 2, z: 10, h: h - 10, d: w / 2 }, art(d, 3));
  },
  cup(P) {
    const [cx, cy] = P(0, 0, 112), r = 58 * Math.SQRT2 * P.s;
    return cyl(P, 0, 0, 82, 0, 9) + tube(P, [[34, -34, 92], [74, -74, 90], [80, -80, 58], [54, -54, 36], [26, -26, 34]], 11, { smooth: true }) + lathe(P, 0, 0, [[30, 9], [44, 24], [54, 54], [58, 112]], { soft: true }) + `<ellipse class="sil" cx="${cx}" cy="${cy}" rx="${r}" ry="${r / 2}"/><ellipse class="sil hi" cx="${cx}" cy="${cy + 5 * P.s}" rx="${r - 13 * P.s}" ry="${r / 2 - 8 * P.s}"/>` + [-20, 6, 30].map((x, i) => p(smooth([[cx + x * P.s, cy - 18 * P.s], [cx + (x + 9) * P.s, cy - 38 * P.s], [cx + (x - 5) * P.s, cy - 60 * P.s], [cx + (x + 5) * P.s, cy - (78 + i * 6) * P.s]]), "nf thick lo")).join("");
  },
  bag(P, o = {}) {
    const w = 136, d = 66, h = 150, q = { face: "y", x: -w / 2, y: -d / 2, w, h, d };
    return tube(P, [[-30, -d / 2 + 8, h - 4], [-28, -d / 2 + 8, h + 34], [0, -d / 2 + 8, h + 50], [28, -d / 2 + 8, h + 34], [30, -d / 2 + 8, h - 4]], 6, { smooth: true }) + box(P, -w / 2, -d / 2, w / 2, d / 2, 0, h, { r: 5, c: o.logo ? "" : "hi" }) + on(P, q, o.logo ? `<g transform="translate(${w / 2 - 46} 34)">${logoArt(o.logo, 92, { pad: 0.7 })}</g>` : heartArt(w / 2 - 30, 48, 60, "")) + tube(P, [[-30, d / 2 - 6, h - 4], [-28, d / 2 - 6, h + 34], [0, d / 2 - 6, h + 50], [28, d / 2 - 6, h + 34], [30, d / 2 - 6, h - 4]], 6, { smooth: true });
  },
  gift(P) {
    const w = 122, h = 88; let s = box(P, -w / 2, -w / 2, w / 2, w / 2, 0, h, { r: 6 }) + on(P, { face: "y", x: -w / 2, y: 0, z: 0, h, d: w / 2 }, R(w / 2 - 13, 0, 26, h, 0, "sil hi")) + on(P, { face: "x", x: 0, y: w / 2, z: 0, h, d: w / 2 }, R(w / 2 - 13, 0, 26, h, 0, "sil hi"));
    s += box(P, -w / 2 - 8, -w / 2 - 8, w / 2 + 8, w / 2 + 8, h, h + 26, { r: 7 }) + onTop(P, -w / 2 - 8, -w / 2 - 8, h + 26, R(w / 2 - 5, 2, 26, w + 12, 0, "fo y") + R(2, w / 2 - 5, w + 12, 26, 0, "fo y"));
    const c = P(0, 0, h + 26), k = P.s, L = (m) => `M${c[0]} ${c[1]}c${-20 * m * k} ${-52 * k} ${-74 * m * k} ${-54 * k} ${-66 * m * k} ${-20 * k}c${5 * m * k} ${20 * k} ${40 * m * k} ${26 * k} ${66 * m * k} ${20 * k}z`;
    return s + p(L(1), "sil hi") + p(L(-1), "sil hi") + `<circle class="sil hi" cx="${c[0]}" cy="${c[1] - 4 * k}" r="${11 * k}"/>`;
  },
  ticket(P, o = {}) {
    const w = 220, h = 116, n = arc(0, h / 2, 17, 90, -90, 14).reverse(), m = arc(w, h / 2, 17, 90, 270, 14), q = { face: o.face || "y", w, h, d: 14 };
    q.x = q.face === "y" ? -w / 2 : -7; q.y = q.face === "y" ? -7 : w / 2;
    return sweep(P, [[...arc(12, 12, 12, 180, 270, 5), ...arc(w - 12, 12, 12, 270, 360, 5), ...[...m].reverse(), ...arc(w - 12, h - 12, 12, 0, 90, 5), ...arc(12, h - 12, 12, 90, 180, 5), ...[...n].reverse()]], { ...q, b: 4, c: "hi" }) + on(P, q, D(`M${w - 62} 14V${h - 14}`, "nf dash") + starArt(26, 32, 52, "") + R(92, 40, 50, 10, 5, "fo ink") + R(92, 62, 36, 9, 5, "fo yd"));
  },
  books(P, o = {}) {
    let s = ""; [[0, 0, 210, 150, 30, ""], [8, -4, 190, 138, 26, "hi"], [-6, 4, 172, 128, 28, ""]].reduce((z, [dx, dy, w, d, h, c]) => { s += box(P, dx - w / 2, dy - d / 2, dx + w / 2, dy + d / 2, z, z + h, { r: 5, c }) + line(P, [[dx - w / 2 + 8, dy + d / 2, z + 6], [dx + w / 2 - 4, dy + d / 2, z + 6]]) + line(P, [[dx - w / 2 + 8, dy + d / 2, z + h - 6], [dx + w / 2 - 4, dy + d / 2, z + h - 6]]); return z + h; }, 0);
    return s;
  },
  cap(P) {
    const z = 62; return lathe(P, 0, 0, [[54, 0], [56, 6], [56, z]]) + box(P, -92, -92, 92, 92, z, z + 13, { r: 5, c: "hi" }) + tube(P, [[0, 0, z + 14], [84, -20, z + 14], [96, -22, z - 4], [96, -22, z - 44]], 4) + ball(P, 96, -22, z - 50, 8, { flat: true }) + ball(P, 0, 0, z + 15, 6, { flat: true });
  },
  trophy(P, o = {}) {
    const [cx, cy] = P(0, 0, 196), r = 58 * Math.SQRT2 * P.s;
    return box(P, -46, -46, 46, 46, 0, 32, { r: 8 }) + tube(P, [[-40, 40, 172], [-76, 76, 166], [-66, 66, 124], [-30, 30, 112]], 11, { smooth: true, c: "hi" }) + tube(P, [[40, -40, 172], [76, -76, 166], [66, -66, 124], [30, -30, 112]], 11, { smooth: true, c: "hi" }) + lathe(P, 0, 0, [[34, 32], [30, 40], [12, 52], [11, 72], [26, 84], [46, 108], [56, 140], [58, 196]], { c: "hi", soft: true }) + `<ellipse class="sil" cx="${cx}" cy="${cy}" rx="${r}" ry="${r / 2}"/><ellipse class="nf lo" cx="${cx}" cy="${cy}" rx="${r - 9 * P.s}" ry="${r / 2 - 5 * P.s}"/>` + (() => { const q = P(40, 40, 150); return `<g transform="translate(${q[0] - 23 * P.s} ${q[1] - 23 * P.s}) scale(${46 * P.s / 24})"><path class="" d="${STAR}"/></g>`; })();
  },
  dumbbell(P) {
    const d = (x0, x1, R0, c) => { const g = (x) => Array.from({ length: 48 }, (_, i) => { const a = i / 48 * 2 * Math.PI; return P(x, R0 * Math.cos(a), 58 + R0 * Math.sin(a)); }); return p(poly(hull(g(x0).concat(g(x1)))), sil(c)) + p(poly(g(x1).map((q) => q)), "nf lo"); };
    return d(-120, -100, 34, "") + d(-100, -70, 58, "hi") + d(-70, 70, 12, "") + d(70, 100, 58, "hi") + d(100, 120, 34, "");
  },
  globe(P) {
    const [cx, cy] = P(0, 0, 122), r = 78 * Math.SQRT2 * P.s * 0.92, e = (rx, ry, a) => `<ellipse class="nf" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${a} ${cx} ${cy})"/>`;
    return cyl(P, 0, 0, 48, 0, 10) + tube(P, [[0, 0, 10], [0, 0, 40]], 10) + `<circle class="sil hi" cx="${cx}" cy="${cy}" r="${r}"/>` + e(r * 0.42, r, 18) + e(r, r * 0.36, 18) + `<path class="nf" d="M${cx - r * 0.31} ${cy + r * 0.95}L${cx + r * 0.31} ${cy - r * 0.95}"/>` + `<path class="nf thick" d="M${cx - r * 0.35} ${cy + r * 1.12}A${r * 1.17} ${r * 1.17} 0 0 0 ${cx + r * 0.35} ${cy - r * 1.12}"/>`;
  },
  /** Two logos on a balance. */
  scales(P, o = {}) {
    const z = 236, t = o.tilt ?? 14, L = 146, pan = (k, zz, kind, c) => { const x = k * L, y = -k * L, zp = zz - 128; return [[-34, 34], [34, -34], [30, 30]].map(([a, b]) => line(P, [[x, y, zz], [x + a, y + b, zp + 6]], "nf")).join("") + cyl(P, x, y, 52, zp - 4, zp + 6, { c }) + stand(sub(P, x, y, zp + 6), kind, { w: 74, face: "x" }); };
    return cyl(P, 0, 0, 62, 0, 12) + tube(P, [[0, 0, 12], [0, 0, z]], 12) + tube(P, [[-L, L, z - t], [L, -L, z + t]], 9) + ball(P, 0, 0, z + 4, 13, { c: "hi" }) + pan(-1, z - t, o.a, "hi") + pan(1, z + t, o.b, "");
  },
  magnet(P) {
    const A = arc(0, 76, 66, 180, 360, 24), B = arc(0, 76, 28, 360, 180, 24), q = { face: "y", y: -17, d: 34 };
    return sweep(P, [[[-66, 178], ...A, [66, 178], [28, 178], ...B, [-28, 178]]], { ...q, b: 4, c: "hi" }) + [-66, 28].map((u) => sweep(P, [[[u, 142], [u + 38, 142], [u + 38, 178], [u, 178]]], { ...q, b: 3 })).join("");
  },
  target(P, o = {}) {
    const R0 = 92, f = o.face || "y", q = { face: f, w: R0 * 2, h: R0 * 2, d: 20, r: R0, b: 6, n: 22, z: 12, x: f === "y" ? -R0 : -10, y: f === "y" ? -10 : R0 }, c = R0;
    return [-1, 1].map((k) => tube(P, f === "y" ? [[k * 40, -8, 40], [k * 62, -16, 0]] : [[-8, k * 40, 40], [-16, k * 62, 0]], 9)).join("") + panel(P, q) + on(P, q, O(c, c, 62, "sil hi") + O(c, c, 38, "sil") + O(c, c, 15, "sil hi")) + (f === "y" ? tube(P, [[0, 12, 104], [38, 96, 134]], 5) + p(poly([P(34, 88, 131), P(56, 106, 158), P(60, 130, 152), P(42, 104, 136)]), "sil") : tube(P, [[12, 0, 104], [96, 38, 134]], 5));
  },
  plant(P, o = {}) {
    const k = P.s, [cx, cy] = P(0, 0, 74), leaf = (a, l, c) => { const t = a * Math.PI / 180, X = cx + l * k * Math.sin(t), Y = cy - l * k * Math.cos(t), nx = Math.cos(t) * l * 0.26 * k, ny = Math.sin(t) * l * 0.26 * k, mx = (cx + X) / 2, my = (cy + Y) / 2; return p(`M${r2(cx)} ${r2(cy)}Q${r2(mx - nx * 1.7)} ${r2(my - ny * 1.7)} ${r2(X)} ${r2(Y)}Q${r2(mx + nx * 1.7)} ${r2(my + ny * 1.7)} ${r2(cx)} ${r2(cy)}Z`, sil(c)) + p(`M${r2(cx)} ${r2(cy)}L${r2(lerp(cx, X, 0.8))} ${r2(lerp(cy, Y, 0.8))}`, "nf lo"); };
    return leaf(-58, 86, "") + leaf(58, 92, "") + leaf(-26, 122, "hi") + leaf(28, 128, "") + leaf(2, 104, "") + lathe(P, 0, 0, [[28, 0], [38, 60]]) + lathe(P, 0, 0, [[43, 60], [43, 76]]) + `<ellipse class="nf lo" cx="${cx}" cy="${cy - 1.22 * 2 * k}" rx="0" ry="0"/>`;
  },
  shield(P, o = {}) {
    const w = 78, s = [[0, 196], ...bez([0, 196], [26, 178], [52, 170], [w, 168]), ...bez([w, 168], [w, 92], [58, 36], [0, 0]), ...bez([0, 0], [-58, 36], [-w, 92], [-w, 168]), ...bez([-w, 168], [-52, 170], [-26, 178], [0, 196]).slice(0, -1)], f = o.face || "y";
    const q = { face: f, x: f === "y" ? 0 : -12, y: f === "y" ? -12 : 0, d: 24 };
    return sweep(P, [s], { ...q, b: 7, c: "hi" }) + on(P, { ...q, h: 196 }, D("M-32 88L-8 114L36 64", "nf huge"));
  },
  key(P) { return sweep(P, [[...arc(0, 60, 44, 20, 340, 34), [118, 45], [118, 16], [138, 16], [138, 45], [156, 45], [156, 8], [178, 8], [178, 75], [42, 75]], arc(-10, 60, 17, 360, 0, 24)], { x: -66, y: -10, d: 20, b: 4, c: "hi" }); },
  hourglass(P) {
    const g = [[8, 112], [20, 124], [42, 150], [46, 180], [46, 196]], h = [[46, 26], [46, 42], [42, 72], [20, 98], [8, 112]];
    return cyl(P, 0, 0, 64, 0, 14) + lathe(P, 0, 0, h, { soft: true }) + lathe(P, 0, 0, [[40, 27], [34, 40], [8, 62], [1, 66]], { c: "hi" }) + lathe(P, 0, 0, g, { soft: true }) + lathe(P, 0, 0, [[6, 116], [18, 128], [33, 146]], { c: "hi" }) + [[-48, 48], [48, -48]].map(([x, y]) => tube(P, [[x, y, 12], [x, y, 200]], 7)).join("") + cyl(P, 0, 0, 64, 196, 210) + tube(P, [[46, 46, 12], [46, 46, 196]], 7);
  },
  pencil(P, o = {}) {
    const L = 210, w = 21, a = -0.62, m = ([u, v]) => [u * Math.cos(a) - v * Math.sin(a) - 80, u * Math.sin(a) + v * Math.cos(a) + 138], q = { face: "y", y: -10, d: 20, b: 3 };
    return sweep(P, [[[-26, -w], [0, -w], [0, w], [-26, w]].map(m)], q) + sweep(P, [[[0, -w], [L - 44, -w], [L - 44, w], [0, w]].map(m)], { ...q, c: "hi" }) + sweep(P, [[[L - 44, -w], [L, 0], [L - 44, w]].map(m)], q) + p(poly([[L - 13, -6.2], [L, 0], [L - 13, 6.2]].map(m).map(([u, v]) => P(u, 10, v))), "fo ink");
  },
  credit(P, o = {}) { const w = 206, h = 130, q = { face: o.face || "y", w, h, d: 12, r: 15, b: 5 }; q.x = q.face === "y" ? -w / 2 : -6; q.y = q.face === "y" ? -6 : w / 2; return panel(P, { ...q, c: "hi" }) + on(P, q, R(5, 26, w - 10, 22, 0, "fo ink") + R(18, 82, 34, 26, 6, "") + R(120, 96, 66, 9, 5, "fo yd")); },
  robot(P) {
    const f = { face: "y", x: -62, y: -46, z: 96, w: 124, h: 98, d: 92, r: 24, b: 7 };
    return box(P, -48, -36, 48, 36, 0, 14, { r: 12 }) + box(P, -40, -30, 40, 30, 14, 88, { r: 16 }) + on(P, { face: "y", x: -40, y: 0, z: 14, h: 74, d: 30 }, R(24, 26, 32, 7, 4) + R(24, 40, 20, 7, 4, "fo y")) + box(P, -14, -12, 14, 12, 88, 98, { r: 6, flat: true }) + tube(P, [[0, 0, 190], [0, 0, 222]], 5) + ball(P, 0, 0, 228, 11, { c: "hi" }) + box(P, -62, -46, 62, 46, 96, 194, { r: 24, b: 6 }) + on(P, f, R(17, 25, 90, 48, 22, "sil hi") + O(42, 49, 8, "fo ink") + O(82, 49, 8, "fo ink"));
  },
  /** A chip with a logo, its pins out. */
  chip(P, o = {}) {
    const w = o.w ?? 168, h = 30; let s = "";
    for (let i = 0; i < 5; i++) { const t = -w / 2 + w * (i + 1) / 6; s += tube(P, [[t, -w / 2, 12], [t, -w / 2 - 20, 12], [t, -w / 2 - 20, 0]], 5) + tube(P, [[-w / 2, t, 12], [-w / 2 - 20, t, 12], [-w / 2 - 20, t, 0]], 5); }
    s += box(P, -w / 2, -w / 2, w / 2, w / 2, 4, 4 + h, { r: 18, b: 5, c: "hi" });
    for (let i = 0; i < 5; i++) { const t = -w / 2 + w * (i + 1) / 6; s += tube(P, [[t, w / 2, 14], [t, w / 2 + 20, 14], [t, w / 2 + 20, 0]], 5) + tube(P, [[w / 2, t, 14], [w / 2 + 20, t, 14], [w / 2 + 20, t, 0]], 5); }
    return s + (o.logo ? flat(sub(P, 0, 0, 4 + h), o.logo, { w: w * 0.62, h: 16 }) : "");
  },
  link(P, o = {}) { const L = (x, y, f, c) => sweep(P, [ringU(rrect(0, 0, 150, 78, 39, 12)), ringU(rrect(24, 24, 126, 54, 15, 8)).reverse()], { face: f, x, y, z: o.z ?? 0, d: 22, b: 3.5, c }); return L(-132, -11, "y", "hi") + L(-22, -8, "y", ""); },
  frame(P, o = {}) { const w = 200, h = 168, q = { face: o.face || "x", w, h, d: 16, r: 12, b: 13 }; q.x = q.face === "y" ? -w / 2 : -8; q.y = q.face === "y" ? -8 : w / 2; return panel(P, q) + on(P, q, pic(16, 16, w - 32, h - 32, { r: 5 })); },
  hash: (P, o = {}) => glyph(P, "#", { x: -glyphW("#", 190) / 2, y: -20, h: 190, c: "hi", ...o }),
  mention: (P, o = {}) => glyph(P, "@", { x: -glyphW("@", 170) / 2, y: -18, z: 26, h: 170, d: 32, c: "hi", ...o }),
  dollar: (P, o = {}) => glyph(P, "$", { x: -glyphW("$", 170) / 2, y: -20, z: 22, h: 170, c: "hi", ...o }),
  question: (P, o = {}) => glyph(P, "?", { x: -glyphW("?", 200) / 2, y: -22, h: 200, c: "hi", ...o }),
  percent: (P, o = {}) => glyph(P, "%", { x: -glyphW("%", 160) / 2, y: -18, h: 160, c: "hi", ...o }),
  lens(P, o = {}) {
    const f = o.face || "y", m = f === "y" ? 1 : 1, a = -48 * Math.PI / 180, R0 = 74, cz = 142, q = { face: f, x: f === "y" ? 0 : -10, y: f === "y" ? -10 : 0, d: 20 };
    const h = [[R0 - 4, -13], [R0 + 98, -15], [R0 + 98, 15], [R0 - 4, 13]].map(([u, v]) => [m * (u * Math.cos(a) - v * Math.sin(a)), cz + u * Math.sin(a) + v * Math.cos(a)]);
    return sweep(P, [round(h, 9)], { ...q, b: 3 }) + on(P, { ...q, h: cz, d: 10 }, O(0, 0, R0 - 8, "glass") + (o.art || "")) + sweep(P, [arc(0, cz, R0, 0, 359, 60), arc(0, cz, R0 - 17, 359, 0, 50)], { ...q, b: 3, c: "hi" }) + on(P, { ...q, h: cz }, D("M-40 -22A46 46 0 0 1 -14 -43", "nf thick w2"));
  },
  /** A podium with three logos on it. */
  podium(P, o = {}) {
    const w = 112, H = [104, 66, 40], g = w + 3, order = [1, 0, 2]; let s = "";
    [[-1, 1], [0, 0], [1, 2]].forEach(([k, i]) => { const x = k * g, y = -k * g, Q = sub(P, x, y, 0); s += box(Q, -w / 2, -w / 2, w / 2, w / 2, 0, H[i], { r: 13, c: i ? "" : "hi" }) + (o.logos[i] ? stand(sub(Q, 0, 0, H[i]), o.logos[i], { w: i ? 92 : 108, face: o.face || "y" }) : ""); });
    return s;
  },
  scissors(P) { const a = (m) => [[-8 * m, 74], [50 * m, 196], [62 * m, 190], [8 * m, 66]]; const h = (u, c) => sweep(P, [arc(u, 34, 32, 0, 359, 34), arc(u, 34, 17, 359, 0, 28)], { y: -8, d: 16, b: 3, c }); return sweep(P, [round(a(1), 3)], { y: -8, d: 16, b: 2.5 }) + sweep(P, [round(a(-1), 3)], { y: -8, d: 16, b: 2.5 }) + h(-36, "hi") + h(36, "hi") + (() => { const q = P(0, 9, 78); return `<circle class="fo ink" cx="${q[0]}" cy="${q[1]}" r="${5 * P.s}"/>`; })(); },
  gavel(P) { const g = (y, R0, x = 0) => Array.from({ length: 40 }, (_, i) => { const a = i / 40 * 2 * Math.PI; return P(x + R0 * Math.cos(a), y, 96 + R0 * Math.sin(a)); }); const c = (a, b, R0, k) => p(poly(hull(g(a, R0).concat(g(b, R0)))), sil(k)) + p(poly(g(b, R0)), "nf lo"); return cyl(P, 0, 34, 66, 0, 22) + tube(P, [[0, 0, 96], [138, -14, 54]], 14) + c(-66, -46, 38, "") + c(-46, 46, 31, "hi") + c(46, 66, 38, ""); },
  tooth(P) { return sweep(P, [[...bez([-56, 150], [-78, 110], [-52, 70], [-46, 20]), ...bez([-46, 20], [-42, -8], [-22, -4], [-18, 28]), ...bez([-18, 28], [-14, 62], [14, 62], [18, 28]), ...bez([18, 28], [22, -4], [42, -8], [46, 20]), ...bez([46, 20], [52, 70], [78, 110], [56, 150]), ...bez([56, 150], [40, 176], [16, 166], [0, 158]), ...bez([0, 158], [-16, 166], [-40, 176], [-56, 150])]], { y: -20, d: 40, b: 5, c: "hi" }); },
  cross: (P, o = {}) => glyph(P, "+", { x: -glyphW("+", 190) / 2, y: -22, z: -glyphW("+", 0) , h: 190, d: 44, c: "hi", ...o }),
  plane(P) { return p(poly([P(-120, 10, 84), P(120, -60, 150), P(-20, 40, 92)]), "sil hi") + p(poly([P(-20, 40, 92), P(120, -60, 150), P(-6, 78, 66)]), "sil") + p(poly([P(-120, 10, 84), P(120, -60, 150), P(-52, -30, 124)]), "sil") + p(poly([P(-20, 40, 92), P(-34, 52, 48), P(6, 44, 78)]), "fo ink"); },
};
export { GLYPHS, rrect, circ, r2, lerp };
