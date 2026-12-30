// What each type of post shows: the logos the post is about and one object from its topic, so two posts of one type
// rarely share a picture. Positions are floor points on the 1200 x 630 canvas; Scene mirrors half the covers side to side.

import { Scene, hashOf } from "./stage.mjs";
import { box, cyl, stand, flat, sub } from "./kit.mjs";

// How tall each object stands at scale 1, in px, so a scene can ask for a height.
const TALL = { phone: 290, clock: 235, envelope: 185, megaphone: 215, mic: 266, play: 205, slate: 225, camera: 170, clipboard: 262, gear: 180, people: 170, bubble: 195, heart: 175, star: 170, pin: 206, bulb: 226, rocket: 284, stairs: 330, bars: 260, funnel: 300, coins: 170, tag: 190, house: 205, shop: 185, building: 300, cup: 190, bag: 250, gift: 195, ticket: 175, books: 130, cap: 130, trophy: 245, dumbbell: 165, globe: 250, magnet: 220, target: 230, plant: 250, shield: 240, key: 140, hourglass: 262, pencil: 250, credit: 185, robot: 292, link: 120, frame: 225, hash: 240, mention: 245, dollar: 240, question: 245, percent: 200, scissors: 245, gavel: 170, tooth: 215, cross: 190, lens: 270, page: 260, card: 250, chip: 120, plane: 190 };
const tall = (name, px) => px / (TALL[name] || 220);

// The first match wins, so the most telling words come first. "a|b" means either one, picked by the post's address.
const TOPIC = [
  [/funding|investor|hedge|salary|price|cheap|pay-per/, "coins"], [/startup|growth/, "rocket"], [/agency|agencies|recruit|applicant|staffing|hiring|platform/, "people|clipboard"],
  [/canad|europe|-uk|usa|toronto|vancouver|new-york|san-francisco|austin|remote/, "pin|globe"], [/intent|signal|trigger|alert/, "target|magnet"], [/enrich|crm|lead|prospect|sales-tools/, "magnet|envelope"],
  [/job-post|job-board|posting-site|employers/, "clipboard|people|megaphone"], [/scraper|scraping|dataset|market|research|intelligence/, "lens|bars"], [/api|mcp|agents|developer/, "chip|key|gear"], [/tech|companies-using|website|technograph/, "lens|chip"], [/data/, "bars|books"],
];
const topic = (spec) => {
  if (spec.prop) return spec.prop;
  const names = (TOPIC.find(([re]) => re.test(spec.slug)) ?? [0, "trophy|star|bulb"])[1].split("|");
  return names[hashOf(`${spec.slug}:t`) % names.length];
};

const plinth = (w, h, c = "") => (P) => box(P, -w / 2, -w / 2, w / 2, w / 2, 0, h, { r: 16, c });
function onPlinth(S, kind, sx, sy, w, h, c, o) { if (kind) S.logos.push(kind); S.raw((P, face) => plinth(w * 1.3, h, c)(P) + stand(sub(P, 0, 0, h), kind, { w, face }), sx, sy, 1, o); }
function prop(S, name, sx, sy, px, o = {}) {
  if (!name) return;
  if (name === "calendar") return S.put("calendar", sx, sy - 50, px / 330, { nx: 4, ny: 3, hi: 5, nets: [], ...o });
  if (name === "stars") return S.put("bubble", sx, sy, tall("bubble", px), { art: "star", ...o });
  if (name === "gear") return S.put("gear", sx, sy, tall("gear", px), { face: S.face, ...(S.face === "x" ? { x: -14, y: 0 } : { x: 0, y: -14 }), ...o });
  if (name === "bubble") return S.put("bubble", sx, sy, tall("bubble", px), { art: "dots", c: "hi", ...o });
  S.put(name, sx, sy, tall(name, px), o);
}

const SCENES = {
  versus(S, spec) {
    S.put("scales", 600, 555, 1.45, { a: spec.subject, b: spec.vs, tilt: 13 });
  },
  list(S, spec) {
    const T = (spec.tools || []).slice(0, 5), t = topic(spec), v = S.rnd(), n = T.length;
    if (n >= 3 && v < 0.2) {
      // A ladder: every tool on its own step.
      S.saw.push("ladder"); S.logos.push(...T);
      const w = 104, L = T.slice(0, 5), m = L.length;
      S.raw((P, face) => { let s = ""; for (let i = m - 1; i >= 0; i--) { const k = (m - 1) / 2 - i, h = 26 + i * 34, Q = face === "x" ? sub(P, 0, k * w, 0) : sub(P, k * w, 0, 0); s = s + box(Q, -w / 2, -w / 2, w / 2, w / 2, 0, h, { r: 12, c: i === m - 1 ? "hi" : "" }) + stand(sub(Q, 0, 0, h), L[m - 1 - i], { w: 88, face }); } return s; }, 540, 430, 1.4);
      prop(S, t, 905, 560, 250);
    } else if (n >= 4 && v < 0.4) {
      // The topic on a yellow disc, the tools around it.
      const mark = S.items.length;
      S.raw((P) => cyl(P, 0, 0, 118, 0, 26, { c: "hi", b: 6 }), 600, 440);
      prop(S, t, 600, t === "calendar" ? 470 : 425, 235);
      S.group(mark);
      [[330, 330], [870, 330], [300, 505], [900, 505], [600, 590]].forEach(([x, y], i) => { if (T[i]) { S.wire(600, 440, x, y); S.tile(T[i], x, y, 134, { h: 24 }); } });
    } else if (n >= 3 && v < 0.6) { S.put("podium", 590, 440, 1.36, { logos: T }); if (T[3]) S.logo(T[3], 215, 555, 118); if (T[4]) S.logo(T[4], 985, 600, 112); prop(S, t, 1000, 400, 200); }
    else if (n >= 3 && v < 0.82) {
      S.saw.push("board"); S.logos.push(...T);
      const c = 128, nx = n > 4 ? 3 : 2, win = Math.floor(S.rnd() * Math.min(n, 4)), X0 = nx * c / 2;
      S.raw((P) => {
        let s = box(P, -X0 - 18, -c - 18, X0 + 18, c + 18, 0, 16, { r: 26, b: 5 });
        const cells = Array.from({ length: nx * 2 }, (_, k) => [k % nx, Math.floor(k / nx), T[k], k]).sort((a, b) => a[0] + a[1] - b[0] - b[1]);
        for (const [i, j, k, q] of cells) { const Q = sub(P, -X0 + (i + 0.5) * c, (j - 0.5) * c, 16); s += !k ? box(Q, -50, -50, 50, 50, 0, 3, { r: 20, flat: true }) : q === win ? box(Q, -54, -54, 54, 54, 0, 44, { r: 20, c: "hi" }) + flat(sub(Q, 0, 0, 44), k, { w: 100, h: 18 }) : flat(Q, k, { w: 104, h: 20 }); }
        return s;
      }, 560, 375, nx > 2 ? 1.36 : 1.55, { dz: 60 });
      prop(S, t, 960, 545, 250);
    } else {
      const L = T, X = { 1: [600], 2: [470, 720], 3: [370, 600, 830], 4: [300, 495, 690, 885], 5: [250, 425, 600, 775, 950] }[n] || [600], w = n > 4 ? 132 : 150, win = Math.floor(n / 2);
      L.forEach((k, i) => (i === win ? onPlinth(S, k, X[i], 520, w * 1.12, 58, "hi") : onPlinth(S, k, X[i], 520 + (i % 2 ? 24 : -14), w * 0.94, 16)));
      prop(S, t, n > 4 ? 600 : 1000, n > 4 ? 285 : 380, n > 4 ? 190 : 205);
    }
  },
  alternatives(S, spec) {
    const L = (spec.others || []).slice(0, 4);
    onPlinth(S, spec.subject, 285, 460, 168, 18);
    L.forEach((k, i) => { const [x, y] = [[590, 500], [800, 420], [830, 580], [1000, 500]][i]; i ? onPlinth(S, k, x, y, 112, 16) : onPlinth(S, k, x, y, 158, 64, "hi"); });
  },
};

const compose = (spec) => {
  const draw = SCENES[spec.type];
  if (!draw) throw new Error(`${spec.slug}: unknown type "${spec.type}" (one of ${Object.keys(SCENES).join(", ")})`);
  const S = new Scene(spec);
  draw(S, spec);
  return S;
};
export const sceneFor = (spec) => compose(spec).svg();
