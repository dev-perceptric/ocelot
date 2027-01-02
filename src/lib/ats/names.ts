// Company names from job boards. Boards sometimes give a team or page name ("HackerRank Careers", "Wise Worksite
// Field Sales"), or belong to a different company than the one Ocelot looked for. Plain functions for tests.

import { COMMON_WORDS } from "./commonWords.ts";

const FILLER = /^(inc|llc|ltd|limited|co|corp|corporation|company|careers?|jobs?|hiring|hq|labs?|group|technologies|technology|the)$/;

const words = (name: string) => name.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").split(/[^a-z0-9]+/).filter(Boolean);
const core = (name: string) => words(name).filter((w) => !FILLER.test(w));

// "HackerRank Careers" -> "HackerRank"; "Acme Jobs" -> "Acme". Keeps the name when nothing would be left.
export function cleanCompanyName(name: string): string {
  const out = name.trim().replace(/\s+/g, " ").replace(/[\s,|–—-]+(careers?|jobs?|job board|hiring|career site|careers page)$/i, "").trim();
  return out || name.trim();
}

// The company in the name of an Oracle careers site: "Akamai Career Site" -> "Akamai", "Careers at Heathrow" ->
// "Heathrow". null when the name says only what the page is ("Candidate Experience site"), so companies that kept
// Oracle's own name for the page never become one company.
const PAGE = "(?:(?:external|global|internal|corporate|new|our|official|professional|experienced|campus|lateral)\\s+)*";
const KIND = "(?:candidate experience(?: external)?(?: sites?| page| portal)?|careers?(?: opportunities)?(?: sites?| websites?| web site| portal| pages?| sections?| cent(?:er|re)| connection| hub)?|(?:external |online )?(?:job|recruitment|hiring|vacancy|employment) (?:sites?|boards?|portal|system|opportunities|listings?|openings?|page|search)|all jobs|jobs|job|hiring|recruitment|recruiting|talent acquisition|vacancies|opportunities|external(?: site)?)";
const AFTER = "(?:\\s*[-–|:]?\\s*(?:external|internal|global|new|english|en|us|v?\\d+|prod|default|campus|experienced|professional|lateral|new applicants|configuration documentation))*";
const TAIL = new RegExp(`(?:^|[\\s,|:–—-]+)${PAGE}${KIND}${AFTER}[\\s.|:–—-]*$`, "i");
const HEAD = new RegExp(`^${PAGE}${KIND}(?:\\s*[@|:–—-]+\\s*|\\s+(?:at|with|for)\\s+(?:the\\s+)?)`, "i");
export function siteCompany(site: string): string | null {
  let out = site.replace(/[_\s]+/g, " ").trim();
  for (let was = ""; was !== out; ) { was = out; out = out.replace(TAIL, "").replace(HEAD, "").replace(/^[\s|:–—-]+|[\s|:–—-]+$/g, ""); }
  const left = words(out).filter((w) => !/^(the|schools?|partners?|students?|children|childrens|s|site|sites|page|portal|careers?|jobs?|external|internal|global|candidates?|experience|campus|lateral|professional|new|english|default|test|main|home|welcome|cx|us|uk|v?\d+)$/.test(w));
  // Names in Arabic, Chinese and other scripts have no Latin words to look at.
  return out.length > 1 && (left.length || /[^\u0000-\u024f\s–—’]/.test(out)) ? out : null;
}

// Is the company on the board the one Ocelot looked for? The same name once filler words are dropped, written
// together or apart ("Hacker Rank"), or one name plus one more word ("Scale" and "Scale AI").
export function sameCompany(lookedFor: string, onBoard: string): boolean {
  const a = core(lookedFor), b = core(onBoard);
  if (!a.length || !b.length) return words(lookedFor).join("") === words(onBoard).join("");
  if (a.join("") === b.join("")) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  return long.length - short.length <= 1 && short.every((w, i) => long[i] === w);
}

// The employer's name from what its jobs say about it ("Acme Health, Inc. is an equal opportunity employer", "About
// Acme Health"), for boards that never give one (ADP). One line of text per paragraph, so a heading never runs into the next sentence. A wrong name puts jobs under the wrong company, so the same name
// has to come up in most of the jobs, in sentences where an employer's name goes. null when that isn't clear.
const PART = "(?:[\\p{Lu}0-9][\\p{L}\\p{M}0-9_’'ʻ‘.+-]*[\\p{L}\\p{M}0-9_’'+]|\\p{Lu})";
const NAMED = `(${PART}(?:(?:[^\\S\\n]+(?:(?:of|on|the|and|for|de|&|[-–])[^\\S\\n]+){0,2}|[^\\S\\n]*&[^\\S\\n]*)${PART}){0,6}(?:,?[^\\S\\n]+(?:Inc|LLC|L\\.L\\.C|Ltd|Corp|Co|PLLC|LLP|P\\.C|PC)\\b\\.?)?)`;
const ALSO = "(?:[^\\S\\n]*\\([^)\\n]{2,60}\\))?(?:,?[^\\S\\n]+(?:and|or) its (?:affiliates|subsidiaries)[\\w ]{0,20})?,?";
const SAYS: [RegExp, number][] = [
  // The line about equal opportunity names the employer itself.
  [new RegExp(`${NAMED}${ALSO}[^\\S\\n]+(?:is|are)[^\\S\\n]+(?:proud(?:ly)? (?:to be )?|committed to (?:being )?|also )?(?:an? )?(?:equal|EEO\\b|EOE\\b|E\\.?O\\.?E|affirmative|drug)`, "gu"), 3],
  [new RegExp(`${NAMED}${ALSO}[^\\S\\n]+(?:does not|do not|will not|prohibits|never) (?:unlawfully )?(?:discriminat|accept unsolicited|tolerate)`, "gu"), 3],
  [new RegExp(`${NAMED}${ALSO}[^\\S\\n]+(?:is|are)[^\\S\\n]+(?:an?|the|one of|committed|dedicated|proud|seeking|looking|hiring|currently|growing|now)\\b`, "gu"), 2],
  [new RegExp(`${NAMED}${ALSO}[^\\S\\n]+(?:provides|offers|has been|was founded|operates|participates|believes|complies|celebrates|values|recognizes|serves|specializes|reserves)\\b`, "gu"), 2],
  [new RegExp(`\\b(?:At|About|ABOUT|Join|Why|WHY|Welcome to|[Ww]orking (?:at|for)|[Ee]mployment (?:at|with)|[Jj]oining|[Cc]areers? (?:at|with)|[Ll]ife at)[^\\S\\n]+(?:the[^\\S\\n]+)?${NAMED}`, "gu"), 2],
];
// Words that start sentences about the job, the reader or the page, and aren't a company.
const NOT_NAME = /^(?:the|this|that|these|our|we|you|your|us|he|she|it|they|who|what|when|where|all|any|each|every|other|if|as|in|on|for|to|a|an|and|or|no|not|there|employees?|employers?|employment|applicants?|candidates?|individuals?|company|companies|organization|agency|position|job|role|work|working|team|teams|staff|members?|department|division|location|schedule|shift|hours|pay|salary|compensation|benefits?|bonus|insurance|medical|dental|vision|description|summary|overview|responsibilities|duties|requirements|qualifications|skills|education|experience|ability|knowledge|equal|opportunity|eeo|eoe|ada|fmla|title|vii|act|federal|state|local|united|states|america|u\.?s\.?a?|manager|supervisor|director|assistant|associate|technician|engineer|specialist|coordinator|representative|driver|nurse|rn|lpn|cna|teacher|analyst|administrator|operator|officer|clerk|intern|leader|lead|senior|sr|jr|general|full|part|time|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|must|please|note|apply|now|here|today|about|why|join|with|core|values|mission|vision|culture|disclaimer|reasonable|accommodations?|accommodation|e-?verify|everify|adp|linkedin|facebook|google|microsoft|office|excel|cpr|cdl|osha|covid(?:-19)?|ca|ny|tx|fl|san|new|york|california|texas|florida|\d+)$/i;

// Names made only of these say what kind of place it is, not which one ("Federally Qualified Health Center").
const KIND_OF_PLACE = /^(?:universit(?:y|ies)|colleges?|hospitals?|schools?|cent(?:er|re)s?|health|healthcare|care|clinics?|communit(?:y|ies)|federally|qualified|medical|church|city|county|town|district|services?|systems?|foundation|network|bank|hotel|resort|restaurant|nonprofit|non|profit|authority|association|group|partners|of|and|for)$/;
export function companyInTexts(texts: string[]): string | null {
  const names = new Map<string, { score: number; jobs: Set<number>; best: number; as: Map<string, number> }>();
  texts.forEach((text, i) => {
    const said = new Map<string, number>();
    for (const [re, weight] of SAYS) for (const m of text.matchAll(re)) {
      const name = m[1].replace(/^(?:You|We|I)['’]\w+\s.*$/, "").replace(/^(?:(?:At|About|ABOUT|Join|Why|WHY|The|THE|Our|Welcome|Here|Company|Description|Overview|Summary|Job|Who We Are|Us|Website|Statement|Policy|Equal (?:Employment )?Opportunity(?: Employer)?|EEO|EOE)[:\s]+)+/, "").replace(/[\s,.–-]+$/, (t) => (/\.$/.test(t) && /\b(?:Inc|Co|Corp|Ltd)\.$/.test(m[1]) ? "." : "")).trim();
      const parts = words(name);
      if (!core(name).length || name.length < 3 || name.length > 70 || parts.every((w) => NOT_NAME.test(w) || FILLER.test(w)) ) continue;
      // One everyday word ("Safety is a...") is a heading or the end of a longer name.
      if (parts.every((w) => KIND_OF_PLACE.test(w) || FILLER.test(w))) continue;
      if (core(name).length === 1 && COMMON_WORDS.has(core(name)[0])) continue;
      const key = core(name).join(" ");
      said.set(key, Math.max(said.get(key) ?? 0, weight));
      const n = names.get(key) ?? { score: 0, jobs: new Set<number>(), best: 0, as: new Map<string, number>() };
      n.as.set(name, (n.as.get(name) ?? 0) + 1);
      names.set(key, n);
    }
    for (const [key, weight] of said) { const n = names.get(key)!; n.score += weight; n.jobs.add(i); n.best = Math.max(n.best, weight); }
  });
  const ranked = [...names.values()].sort((a, b) => b.score - a.score || b.jobs.size - a.jobs.size);
  const [first, second] = ranked;
  if (!first || first.jobs.size < Math.max(2, texts.length * 0.6) || (second && second.score >= first.score)) return null;
  // "Queens" in some lines and "Queens University" in others: the whole name, when it's in half the jobs too.
  const key = (n: typeof first) => [...names].find(([, v]) => v === n)![0];
  const whole = ranked.filter((n) => n !== first && ` ${key(n)} `.includes(` ${key(first)} `) && n.jobs.size >= Math.max(2, texts.length * 0.5))[0] ?? first;
  const name = [...whole.as].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)[0][0];
  // Many companies share their initials ("TSI"), so those only count when the jobs spell them out: "Texas Steel Inc (TSI)".
  if (!/^[A-Z&.]{2,5}$/.test(name)) return name;
  const full = texts.map((t) => t.match(new RegExp(`${NAMED}\\s*\\(["“']?${name.replace(/[.&]/g, "\\$&")}["”']?\\)`, "u"))?.[1]).filter((n): n is string => !!n && core(n).length > 1);
  return full.find((n) => full.filter((x) => x === n).length * 2 > full.length)?.replace(/^(?:At|About|Join|The)\s+/, "") ?? null;
}
