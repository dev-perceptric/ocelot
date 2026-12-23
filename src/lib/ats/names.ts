// Company names from job boards. Boards sometimes give a team or page name ("HackerRank Careers", "Wise Worksite
// Field Sales"), or belong to a different company than the one Ocelot looked for. Plain functions for tests.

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
