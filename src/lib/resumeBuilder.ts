// The résumé builder's data (docs/m11-resume-builder.md): what the form holds, how it's checked, and the layout
// both the live preview and the PDF are drawn from. Plain functions with no imports, so tests can load them.

export type Template = "classic" | "modern";
export type Paper = "letter" | "a4";

export const TEMPLATES: { value: Template; label: string }[] = [
  { value: "classic", label: "Classic" },
  { value: "modern", label: "Modern" },
];
export const PAPERS: { value: Paper; label: string }[] = [
  { value: "letter", label: "Letter (US and Canada)" },
  { value: "a4", label: "A4 (most other countries)" },
];

export type Job = { id: string; title: string; company: string; place: string; start: string; end: string; current: boolean; bullets: string[] };
export type School = { id: string; school: string; degree: string; place: string; start: string; end: string; notes: string };
export type Project = { id: string; name: string; link: string; about: string };
export type Cert = { id: string; name: string; issuer: string; year: string };
export type Lang = { id: string; name: string; level: string };

export type ResumeData = {
  contact: { name: string; email: string; phone: string; city: string; links: string[] };
  headline: string;
  summary: string;
  experience: Job[];
  education: School[];
  skills: string[];
  projects: Project[];
  certifications: Cert[];
  languages: Lang[];
  paper: Paper;
};

// Sizes kept small enough for a few pages and a sane database row.
const SHORT_TEXT = 120;
const LINE_TEXT = 200;
const PHONE_TEXT = 40;
const LANGUAGE_TEXT = 60;
const SUMMARY_TEXT = 1500;
const BULLET_TEXT = 400;
const BULLETS_PER_JOB = 12;
const ABOUT_TEXT = 600;
const NOTES_TEXT = 400;
const MAX_JOBS = 20;
const MAX_SCHOOLS = 10;
const MAX_SKILLS = 50;
const SKILL_TEXT = 60;
const MAX_PROJECTS = 10;
const MAX_CERTS = 15;
const MAX_LANGS = 15;
const MAX_LINKS = 4;
export const LIMITS = {
  short: SHORT_TEXT, line: LINE_TEXT, summary: SUMMARY_TEXT, bullet: BULLET_TEXT, bullets: BULLETS_PER_JOB, about: ABOUT_TEXT, notes: NOTES_TEXT,
  jobs: MAX_JOBS, schools: MAX_SCHOOLS, skills: MAX_SKILLS, skill: SKILL_TEXT, projects: MAX_PROJECTS, certs: MAX_CERTS, langs: MAX_LANGS, links: MAX_LINKS,
} as const;
const FIRST_YEAR = 1940;
const LAST_YEAR = 2100;
const MONTHS_IN_YEAR = 12;
const MAX_MISSING_SHOWN = 20;
const FILE_NAME_TEXT = 100;
const ID_RADIX = 36;
const ID_START = 2; // skips the "0." in front
const ID_LENGTH = 10;
const SPACE_CODE_POINT = 0x20;

export const newId = () => Math.random().toString(ID_RADIX).slice(ID_START, ID_LENGTH);

export const emptyJob = (): Job => ({ id: newId(), title: "", company: "", place: "", start: "", end: "", current: false, bullets: [] });
export const emptySchool = (): School => ({ id: newId(), school: "", degree: "", place: "", start: "", end: "", notes: "" });
export const emptyProject = (): Project => ({ id: newId(), name: "", link: "", about: "" });
export const emptyCert = (): Cert => ({ id: newId(), name: "", issuer: "", year: "" });
export const emptyLang = (): Lang => ({ id: newId(), name: "", level: "" });

export function emptyResume(): ResumeData {
  return {
    contact: { name: "", email: "", phone: "", city: "", links: [] },
    headline: "", summary: "", experience: [], education: [], skills: [], projects: [], certifications: [], languages: [], paper: "letter",
  };
}

// What Ocelot already knows about the person, to start the form with.
export type Known = { name?: string | null; email?: string | null; phone?: string | null; city?: string | null; headline?: string | null; links?: string[]; languages?: string[] };

export function prefillResume(k: Known, paper: Paper = "letter"): ResumeData {
  const r = emptyResume();
  r.contact = {
    name: k.name?.trim() ?? "", email: k.email?.trim() ?? "", phone: k.phone?.trim() ?? "", city: k.city?.trim() ?? "",
    links: (k.links ?? []).map((l) => l.trim()).filter(Boolean).slice(0, LIMITS.links),
  };
  r.headline = k.headline?.trim() ?? "";
  r.languages = (k.languages ?? []).filter(Boolean).slice(0, LIMITS.langs).map((name) => ({ ...emptyLang(), name }));
  r.experience = [emptyJob()];
  r.education = [emptySchool()];
  r.paper = paper;
  return r;
}

// ---------- Checking what comes in ----------

// Control characters other than tab and newline: matches "\u0007", leaves "a" and "\n".
// Try it: https://regex101.com/?regex=%5B%5Cu0000-%5Cu0008%5Cu000b%5Cu000c%5Cu000e-%5Cu001f%5Cu007f%5D&flags=g
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;
// A line break with the spaces around it: matches " \n  ", leaves "a b".
// Try it: https://regex101.com/?regex=%5Cs%2A%5Cn%5Cs%2A&flags=g
const BREAK = /\s*\n\s*/g;
// A short id made by newId: matches "k3j9x0a1", rejects "Robert'); drop".
// Try it: https://regex101.com/?regex=%5E%5Ba-z0-9%5D%7B1%2C16%7D%24
const ID = /^[a-z0-9]{1,16}$/;
// A year, or a year and month: matches "2024" and "2024-03", rejects "03/2024".
// Try it: https://regex101.com/?regex=%5E%28%5Cd%7B4%7D%29%28%3F%3A-%28%5Cd%7B2%7D%29%29%3F%24
const YEAR_MONTH = /^(\d{4})(?:-(\d{2}))?$/;
// Exactly four digits: matches "2021", rejects "21".
// Try it: https://regex101.com/?regex=%5E%5Cd%7B4%7D%24
const YEAR = /^\d{4}$/;

const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(CONTROL, "").slice(0, max) : "");
const one = (v: unknown, max: number) => str(v, max).replace(BREAK, " ");
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const arr = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);
const id = (v: unknown) => (typeof v === "string" && ID.test(v) ? v : newId());

// "2024" or "2024-03". Anything else is dropped.
export function cleanMonth(v: unknown): string {
  if (typeof v !== "string") return "";
  const m = YEAR_MONTH.exec(v.trim());
  if (!m) return "";
  const y = Number(m[1]);
  if (y < FIRST_YEAR || y > LAST_YEAR) return "";
  if (m[2] && (Number(m[2]) < 1 || Number(m[2]) > MONTHS_IN_YEAR)) return m[1];
  return m[0];
}

// Takes whatever the browser sent and keeps only what fits. Never throws.
export function cleanResume(raw: unknown): ResumeData {
  const r = obj(raw);
  const c = obj(r.contact);
  const lines = (v: unknown, n: number, max: number) => arr(v, n).map((x) => one(x, max).trim()).filter(Boolean);
  return {
    contact: {
      name: one(c.name, LIMITS.short), email: one(c.email, LIMITS.short), phone: one(c.phone, PHONE_TEXT), city: one(c.city, LIMITS.short),
      links: lines(c.links, LIMITS.links, LIMITS.line),
    },
    headline: one(r.headline, LIMITS.line),
    summary: str(r.summary, LIMITS.summary),
    experience: arr(r.experience, LIMITS.jobs).map((x) => {
      const j = obj(x);
      return {
        id: id(j.id), title: one(j.title, LIMITS.short), company: one(j.company, LIMITS.short), place: one(j.place, LIMITS.short),
        start: cleanMonth(j.start), end: j.current === true ? "" : cleanMonth(j.end), current: j.current === true,
        bullets: arr(j.bullets, LIMITS.bullets).map((b) => one(b, LIMITS.bullet)),
      };
    }),
    education: arr(r.education, LIMITS.schools).map((x) => {
      const s = obj(x);
      return {
        id: id(s.id), school: one(s.school, LIMITS.short), degree: one(s.degree, LIMITS.short), place: one(s.place, LIMITS.short),
        start: cleanMonth(s.start), end: cleanMonth(s.end), notes: str(s.notes, LIMITS.notes),
      };
    }),
    skills: lines(r.skills, LIMITS.skills, LIMITS.skill),
    projects: arr(r.projects, LIMITS.projects).map((x) => {
      const p = obj(x);
      return { id: id(p.id), name: one(p.name, LIMITS.short), link: one(p.link, LIMITS.line), about: str(p.about, LIMITS.about) };
    }),
    certifications: arr(r.certifications, LIMITS.certs).map((x) => {
      const p = obj(x);
      return { id: id(p.id), name: one(p.name, LIMITS.short), issuer: one(p.issuer, LIMITS.short), year: YEAR.test(String(p.year ?? "")) ? String(p.year) : "" };
    }),
    languages: arr(r.languages, LIMITS.langs).map((x) => {
      const p = obj(x);
      return { id: id(p.id), name: one(p.name, LANGUAGE_TEXT), level: one(p.level, LANGUAGE_TEXT) };
    }),
    paper: r.paper === "a4" ? "a4" : "letter",
  };
}

// Where a skills line splits: matches "," ";" and a line break, leaves "C++" whole.
// Try it: https://regex101.com/?regex=%5B%2C%3B%5Cn%5D
const SKILL_SPLIT = /[,;\n]/;

// Skills typed as one line: "SQL, Python; Figma" becomes three. Repeats are dropped.
export function splitSkills(text: string): string[] {
  const kept = text.split(SKILL_SPLIT).map((s) => s.trim().slice(0, LIMITS.skill)).filter(Boolean);
  return kept.filter((s, i) => kept.findIndex((x) => x.toLowerCase() === s.toLowerCase()) === i).slice(0, LIMITS.skills);
}

// Why the résumé can't be made into a PDF yet, or null when it can.
export function notReady(d: ResumeData): string | null {
  if (!d.contact.name.trim()) return "Add your name first.";
  const main = new Set(["experience", "education", "summary"]);
  if (!resumeBlocks(d).sections.some((s) => main.has(s.key))) return "Add a summary, a job or a school first.";
  return null;
}

// ---------- Layout ----------

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function monthLabel(v: string): string {
  const m = YEAR_MONTH.exec(v);
  if (!m) return "";
  return m[2] ? `${MONTHS[Number(m[2]) - 1]} ${m[1]}` : m[1];
}

// "Mar 2022 – Present", "2019 – 2023", "2021" or "".
export function dateRange(start: string, end: string, current = false): string {
  const a = monthLabel(start);
  const b = current ? "Present" : monthLabel(end);
  if (a && b) return a === b ? a : `${a} – ${b}`;
  if (a && current) return `${a} – Present`;
  return a || b;
}

export type Item = { heading: string; dates: string; sub: string; text: string; bullets: string[] };
export type Section = { key: string; title: string; items: Item[] };
export type Blocks = { name: string; contact: string[]; headline: string; sections: Section[] };

// Marks people type at the start of a bullet: matches "• ", "- " and "* ", leaves "Led".
// Try it: https://regex101.com/?regex=%5E%5B%5Cs%E2%80%A2%5C-%2A%E2%80%93%C2%B7%5D%2B
const BULLET_MARK = /^[\s•\-*–·]+/;

const join = (parts: string[], sep = ", ") => parts.map((p) => p.trim()).filter(Boolean).join(sep);
const item = (p: Partial<Item>): Item => ({ heading: "", dates: "", sub: "", text: "", bullets: [], ...p });
const hasText = (i: Item) => Boolean(i.heading || i.sub || i.text || i.bullets.length);

// The résumé as an ordered list of sections. Empty entries and empty sections are left out.
export function resumeBlocks(d: ResumeData): Blocks {
  const langs = d.languages.filter((l) => l.name.trim()).map((l) => (l.level.trim() ? `${l.name.trim()} (${l.level.trim()})` : l.name.trim()));
  const all: Section[] = [
    { key: "summary", title: "Summary", items: d.summary.trim() ? [item({ text: d.summary.trim() })] : [] },
    { key: "experience", title: "Experience", items: d.experience.map((j) => item({
      heading: j.title.trim() || j.company.trim(),
      sub: j.title.trim() ? join([j.company, j.place]) : j.place.trim(),
      dates: dateRange(j.start, j.end, j.current),
      bullets: j.bullets.map((b) => b.replace(BULLET_MARK, "").trim()).filter(Boolean),
    })) },
    { key: "education", title: "Education", items: d.education.map((s) => item({
      heading: s.degree.trim() || s.school.trim(),
      sub: s.degree.trim() ? join([s.school, s.place]) : s.place.trim(),
      dates: dateRange(s.start, s.end),
      text: s.notes.trim(),
    })) },
    { key: "skills", title: "Skills", items: d.skills.length ? [item({ text: d.skills.join(", ") })] : [] },
    { key: "projects", title: "Projects", items: d.projects.map((p) => item({ heading: p.name.trim(), sub: p.link.trim(), text: p.about.trim() })) },
    { key: "certifications", title: "Certifications", items: d.certifications.map((c) => item({ heading: c.name.trim(), sub: c.issuer.trim(), dates: c.year })) },
    { key: "languages", title: "Languages", items: langs.length ? [item({ text: langs.join(", ") })] : [] },
  ];
  return {
    name: d.contact.name.trim(),
    contact: [d.contact.city, d.contact.phone, d.contact.email, ...d.contact.links].map((x) => x.trim()).filter(Boolean),
    headline: d.headline.trim(),
    sections: all.map((s) => ({ ...s, items: s.items.filter(hasText) })).filter((s) => s.items.length),
  };
}

// Every piece of text on the résumé, for checking which letters the font can draw.
export function allText(b: Blocks): string {
  return [b.name, b.headline, ...b.contact, ...b.sections.flatMap((s) => [s.title, ...s.items.flatMap((i) => [i.heading, i.dates, i.sub, i.text, ...i.bullets])])].join("\n");
}

// Letters the font can't draw, each once, so the person can be told before the PDF goes out.
export function missingLetters(text: string, has: (codePoint: number) => boolean): string[] {
  const missing = Array.from(text).filter((ch) => (ch.codePointAt(0) ?? 0) >= SPACE_CODE_POINT && !has(ch.codePointAt(0) ?? 0));
  return [...new Set(missing)].slice(0, MAX_MISSING_SHOWN);
}

// One run of spaces or tabs: matches "  ", leaves "a".
// Try it: https://regex101.com/?regex=%5Cs%2B
const SPACES = /\s+/;

// The longest start of a word that fits the width (at least one letter).
function fitStart(word: string, width: number, measure: (s: string) => number): number {
  const sizes = Array.from({ length: word.length - 1 }, (_, i) => word.length - 1 - i);
  return sizes.find((n) => measure(word.slice(0, n)) <= width) ?? 1;
}

// Breaks a word wider than the line (a long link) into pieces that fit.
function pieces(word: string, width: number, measure: (s: string) => number): string[] {
  if (word.length <= 1 || measure(word) <= width) return [word];
  const n = fitStart(word, width, measure);
  return [word.slice(0, n), ...pieces(word.slice(n), width, measure)];
}

// Fills lines word by word.
function wrapParagraph(para: string, width: number, measure: (s: string) => number): string[] {
  const words = para.split(SPACES).filter(Boolean).flatMap((w) => pieces(w, width, measure));
  return words.reduce<string[]>((lines, w) => {
    const last = lines.at(-1);
    return last !== undefined && measure(`${last} ${w}`) <= width ? [...lines.slice(0, -1), `${last} ${w}`] : [...lines, w];
  }, []);
}

// Splits text into lines that fit a width. measure gives a string's width. Blank lines between paragraphs stay.
export function wrapText(text: string, width: number, measure: (s: string) => number): string[] {
  const paras = text.split("\n").map((p) => wrapParagraph(p, width, measure));
  // An empty paragraph after the first one is a blank line.
  const keep = (lines: string[], i: number) => (lines.length || i === 0 ? lines : [""]);
  const out = paras.flatMap(keep);
  const lastText = out.findLastIndex((l) => l !== "");
  return out.slice(0, lastText + 1);
}

// Characters a file name can't hold: matches "/" and ":", leaves "é".
// Try it: https://regex101.com/?regex=%5B%5C%5C%2F%3A%2A%3F%22%3C%3E%7C%5Cu0000-%5Cu001f%5D%2B&flags=g
const BAD_FILE_CHARS = /[\\/:*?"<>|\u0000-\u001f]+/g;
// A run of white space: matches "  ", leaves "a".
// Try it: https://regex101.com/?regex=%5Cs%2B&flags=g
const WHITE_RUN = /\s+/g;

// A safe file name for the download: "Hoa Nguyen résumé.pdf".
export function pdfFileName(name: string): string {
  const base = name.replace(BAD_FILE_CHARS, " ").replace(WHITE_RUN, " ").trim().slice(0, FILE_NAME_TEXT) || "Résumé";
  return `${base}.pdf`;
}

// Letters outside plain ASCII, and quotes: matches "é" and '"', leaves "a".
// Try it: https://regex101.com/?regex=%5B%5E%5Cx20-%5Cx7e%5D%7C%22&flags=g
const NOT_ASCII = /[^\x20-\x7e]|"/g;

// The plain-letter file name older browsers read from a download header: "Hoa résumé.pdf" becomes "Hoa r_sum_.pdf".
export function asciiFileName(name: string): string {
  return name.replace(NOT_ASCII, "_");
}
