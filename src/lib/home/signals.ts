// The home page's tools, topics and searches (docs/m13-data-homepage.md). Every number on the page comes from the same
// job search people use, so a tool's count is how many live job posts mention it. Plain functions, so tests can load them.
//
// Left out on purpose: names that are also everyday words (Go, React, Make, Notion, Excel, Workday, Airflow), because the
// search can't tell them apart, and phrases made only of common words ("new market"), which are too slow to search.

export type Tool = { name: string; logo: string };
export const TOOL_GROUPS: { name: string; tools: Tool[] }[] = [
  { name: "Sales and marketing", tools: [
    { name: "Salesforce", logo: "salesforce.svg" }, { name: "HubSpot", logo: "hubspot.svg" }, { name: "Shopify", logo: "shopify.svg" },
    { name: "Zendesk", logo: "zendesk.svg" }, { name: "Google Analytics", logo: "ga.svg" }, { name: "Google Ads", logo: "googleads.svg" },
    { name: "ZoomInfo", logo: "zoominfo.webp" }, { name: "Braze", logo: "braze.svg" }, { name: "Marketo", logo: "marketo.svg" },
    { name: "Salesloft", logo: "salesloft.webp" }, { name: "WordPress", logo: "wordpress.svg" }, { name: "Klaviyo", logo: "klaviyo.webp" },
    { name: "Webflow", logo: "webflow.svg" }, { name: "Ahrefs", logo: "ahrefs.webp" },
  ] },
  { name: "AI", tools: [
    { name: "Claude", logo: "claude.svg" }, { name: "OpenAI", logo: "openai.svg" }, { name: "Cursor", logo: "cursor.svg" },
    { name: "ChatGPT", logo: "openai.svg" }, { name: "PyTorch", logo: "pytorch.svg" }, { name: "Gemini", logo: "gemini.svg" },
    { name: "TensorFlow", logo: "tensorflow.svg" }, { name: "LangChain", logo: "langchain.svg" }, { name: "GitHub Copilot", logo: "copilot.svg" },
  ] },
  { name: "Data", tools: [
    { name: "Python", logo: "python.svg" }, { name: "Snowflake", logo: "snowflake.svg" }, { name: "Databricks", logo: "databricks.svg" },
    { name: "Tableau", logo: "tableau.svg" }, { name: "Power BI", logo: "powerbi.svg" }, { name: "dbt", logo: "dbt.svg" },
    { name: "Looker", logo: "looker.svg" }, { name: "BigQuery", logo: "bigquery.svg" }, { name: "Redshift", logo: "redshift.svg" },
  ] },
  { name: "Cloud and code", tools: [
    { name: "AWS", logo: "aws.svg" }, { name: "Azure", logo: "azure.svg" }, { name: "Kubernetes", logo: "kubernetes.svg" },
    { name: "GCP", logo: "gcp.svg" }, { name: "TypeScript", logo: "typescript.svg" }, { name: "Terraform", logo: "terraform.svg" },
    { name: "Docker", logo: "docker.svg" }, { name: "GitHub", logo: "github.svg" }, { name: "PostgreSQL", logo: "postgresql.svg" },
    { name: "Kafka", logo: "kafka.svg" }, { name: "Datadog", logo: "datadog.svg" }, { name: "GitLab", logo: "gitlab.svg" },
    { name: "MongoDB", logo: "mongodb.svg" }, { name: "Jenkins", logo: "jenkins.svg" },
  ] },
  { name: "Everyday work", tools: [
    { name: "Jira", logo: "jira.svg" }, { name: "SAP", logo: "sap.svg" }, { name: "Slack", logo: "slack.svg" },
    { name: "Figma", logo: "figma.svg" }, { name: "NetSuite", logo: "netsuite.webp" }, { name: "Confluence", logo: "confluence.svg" },
    { name: "Canva", logo: "canva.webp" }, { name: "Asana", logo: "asana.svg" }, { name: "QuickBooks", logo: "quickbooks.svg" },
    { name: "Airtable", logo: "airtable.svg" },
  ] },
];
export const TOOLS = TOOL_GROUPS.flatMap((g) => g.tools);
// The tool inside a search such as "Salesforce administrator".
export const toolIn = (label: string) => TOOLS.find((t) => label === t.name || label.startsWith(`${t.name} `))?.name ?? null;
export const toolLogo = (name: string) => TOOLS.find((t) => t.name === name)?.logo ?? null;

// What companies say they're working on, by kind. Left out: topics that mostly show up in small print rather than in the
// work itself ("phishing" in warnings about fake recruiters, "CCPA" in privacy notices, "DEI" in hiring statements).
export const TOPIC_GROUPS: { key: string; name: string; line: string; topics: string[] }[] = [
  { key: "rules", name: "Rules and standards", line: "Audits and laws a company has to meet", topics: ["GDPR", "HIPAA", "SOC 2", "ISO 27001", "PCI DSS", "SOX compliance", "EU AI Act", "GMP"] },
  { key: "security", name: "Security", line: "Keeping systems and customers safe", topics: ["zero trust", "vulnerability management", "penetration testing", "threat detection", "ransomware"] },
  { key: "ai", name: "AI and automation", line: "New ways of getting work done", topics: ["machine learning", "generative AI", "AI governance", "RPA", "warehouse automation"] },
  { key: "marketing", name: "Marketing", line: "Reaching new customers", topics: ["demand generation", "SEO", "webinars", "trade shows", "lifecycle marketing", "account-based marketing", "conversion rate optimization"] },
  { key: "sales", name: "Sales", line: "Building or changing a sales team", topics: ["sales enablement", "RevOps", "outbound sales", "product-led growth", "net revenue retention"] },
  { key: "growth", name: "New markets", line: "Moving into new places and languages", topics: ["localization", "international expansion", "go-to-market strategy"] },
  { key: "projects", name: "Big projects", line: "Changes that take months and outside help", topics: ["digital transformation", "cloud migration", "ERP implementation", "mergers and acquisitions", "post-merger integration"] },
  { key: "data", name: "Data and costs", line: "Making sense of the numbers", topics: ["data warehouse", "FinOps", "customer lifetime value"] },
  { key: "operations", name: "Running the business", line: "Better ways to plan and produce", topics: ["Six Sigma", "lean manufacturing", "workforce planning", "OKRs"] },
  { key: "finance", name: "Banking and finance", line: "Work that banks and insurers hire for", topics: ["KYC", "FINRA", "fraud prevention"] },
  { key: "health", name: "Health and science", line: "Work inside hospitals and labs", topics: ["clinical trials", "electronic health records", "FHIR", "population health"] },
  { key: "retail", name: "Shops and brands", line: "Selling in stores and online", topics: ["merchandising", "omnichannel", "POS systems"] },
  { key: "climate", name: "Climate goals", line: "Using less energy and reporting on it", topics: ["sustainability", "decarbonization"] },
];
export const TOPICS = TOPIC_GROUPS.flatMap((g) => g.topics);

// The systems companies run their career pages on, that Ocelot reads (docs/job-boards.md).
export const BOARDS: Tool[] = [
  { name: "Greenhouse", logo: "greenhouse.webp" }, { name: "Lever", logo: "lever.webp" }, { name: "Ashby", logo: "ashby.webp" },
  { name: "Workday", logo: "workday.webp" }, { name: "SmartRecruiters", logo: "smartrecruiters.webp" }, { name: "Workable", logo: "workable.webp" },
  { name: "BambooHR", logo: "bamboohr.webp" }, { name: "Rippling", logo: "rippling.webp" }, { name: "Teamtailor", logo: "teamtailor.webp" },
  { name: "Personio", logo: "personio.webp" }, { name: "Recruitee", logo: "recruitee.webp" }, { name: "Breezy", logo: "breezy.webp" },
  { name: "Pinpoint", logo: "pinpoint.webp" }, { name: "Jobvite", logo: "jobvite.webp" }, { name: "JazzHR", logo: "jazzhr.webp" },
  { name: "iCIMS", logo: "icims.webp" },
];

// The "Find companies" panel: kinds of signals, each with up to four searches. A pick is words to look for, or a job area.
export type Pick = { key: string; label: string; q?: string; category?: string; industry?: string; role?: string; level?: string[] };
const words = (label: string): Pick => ({ key: label.toLowerCase().replace(/[^a-z0-9]+/g, "-"), label, q: label });
const area = (label: string, category: string): Pick => ({ key: `team-${category}`, label, category });
export const KINDS: { key: string; name: string; verb: string; picks: Pick[] }[] = [
  { key: "tools", name: "Technologies", verb: "mentioning", picks: ["HubSpot", "Salesforce", "Shopify", "Snowflake"].map(words) },
  { key: "ai", name: "AI tools", verb: "mentioning", picks: ["Claude", "ChatGPT", "Cursor", "GitHub Copilot"].map(words) },
  { key: "hiring", name: "Hiring", verb: "hiring for", picks: [area("Marketing", "marketing"), area("Sales", "sales"), area("Engineering", "engineering"), area("Design", "design")] },
  { key: "first", name: "First hires", verb: "looking for a", picks: ["first sales hire", "first marketing hire", "first finance hire"].map(words) },
  { key: "priorities", name: "Priorities", verb: "working on", picks: ["demand generation", "SEO", "account-based marketing", "localization"].map(words) },
  { key: "compliance", name: "Compliance", verb: "working on", picks: ["SOC 2", "HIPAA", "GDPR", "ISO 27001"].map(words) },
  { key: "data", name: "Data and AI", verb: "working on", picks: ["machine learning", "data warehouse", "Databricks", "dbt"].map(words) },
];
// Words the signals pages search for (src/lib/signalPages.ts). They aren't on the topic list, so they have no daily count.
const SIGNAL_WORDS = [
  "Salesforce administrator", "Salesforce developer", "SAP consultant", "NetSuite administrator",
  "store openings", "new store opening", "site expansion", "greenfield", "market entry", "EMEA expansion",
  "data silos", "legacy systems", "technical debt", "manual processes", "CMMS", "observability", "applicant tracking system", "expense management",
  "biotech", "life sciences", "logistics", "renewable energy", "forklift", "HVAC", "preventive maintenance", "fleet management", "reduce churn", "on-time delivery",
];
const role = (label: string, category: string, slug: string): Pick => ({ key: `role-${slug}`, label, category, role: slug });
const leaders = (label: string, category: string): Pick => ({ key: `leaders-${category}`, label, category, level: ["director", "executive"] });
// Searches the solutions pages add (src/lib/solutions.ts): a job area, sometimes inside one industry.
const inIndustry = (label: string, category: string, industry: string): Pick => ({ key: `team-${category}-${industry}`, label, category, industry });
const MORE_PICKS: Pick[] = [
  area("Finance", "finance"), area("Healthcare", "healthcare"), area("Operations", "operations"),
  inIndustry("Sales", "sales", "hr"), inIndustry("Marketing", "marketing", "hr"), inIndustry("Engineering", "engineering", "hr"), inIndustry("Customer success", "customer_success", "hr"),
  role("Sales operations", "sales", "sales_ops"), role("Marketing operations", "marketing", "marketing_ops"), role("Customer support", "customer_success", "support"), role("DevOps and SRE", "engineering", "devops"),
  leaders("Sales leaders", "sales"), leaders("Marketing leaders", "marketing"), leaders("Engineering leaders", "engineering"), leaders("Finance leaders", "finance"),
];
// Every search the site can answer in place: the panel's own, then every tool and topic, then the ones above.
export const PICKS: Pick[] = [...KINDS.flatMap((k) => k.picks), ...TOOLS.map((t) => words(t.name)), ...TOPICS.map(words), ...SIGNAL_WORDS.map(words), ...MORE_PICKS]
  .filter((p, i, all) => all.findIndex((x) => x.key === p.key) === i);
export const pickByKey = (key: string | null | undefined): Pick | null => PICKS.find((p) => p.key === key) ?? null;
export const pickFor = (term: string): Pick => words(term);
export const pickHref = (p: Pick) => (p.q ? jobsHref(p.q)
  : `/jobs?${p.role ? `role=${p.role}` : `category=${p.category}`}${p.industry ? `&industry=${p.industry}` : ""}${p.level ? `&level=${p.level.join(",")}` : ""}`);
// The same search for the server (searchJobs), so a count always matches the page it links to.
export const pickSearch = (p: Pick) => ({ q: p.q ? asQuery(p.q) : undefined, category: p.category, role: p.role, industry: p.industry, level: p.level });
// "As our first sales hire" is a company starting a team. "Experience as a first sales hire" is only asking for someone
// who has done it before, so those posts come after.
export const isOwnFirst = (q: Quote | null) => !!q && /\b(our|the|be|their|we.re hiring a|looking for a)(\s+(very|founding))?\s*$/i.test(q.before) && !/\b(experience|previous|prior|former|been|ideally)\b[^.]*$/i.test(q.before);
// How many live jobs a search finds, in words. Null when there's no number to show.
export function countLine(p: Pick, total: number): string | null {
  if (!total) return null;
  const n = total.toLocaleString("en-US"), jobs = total === 1 ? "job" : "jobs";
  if (p.q) return `${n} live ${jobs} ${total === 1 ? "mentions" : "mention"} ${p.q}`;
  const name = /^[A-Z][a-z]/.test(p.label) ? p.label[0].toLowerCase() + p.label.slice(1) : p.label;
  return p.level ? `${n} live ${jobs} for ${name}` : `${n} live ${name.replace(/^devOps/, "DevOps")} ${jobs}`;
}
export const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

// Tools or topics that fit what someone typed: names that start with it first, then names that hold it.
export function suggest(names: string[], typed: string, max = 7): string[] {
  const q = typed.trim().toLowerCase();
  if (!q) return [];
  const at = (n: string) => n.toLowerCase().split(/[\s-]+/).findIndex((_, i, parts) => parts.slice(i).join(" ").startsWith(q.replace(/-/g, " ")));
  return names.map((n) => ({ n, i: at(n) })).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i || a.n.localeCompare(b.n)).slice(0, max).map((x) => x.n);
}

// One word is searched as it is. Several words keep their order, so "data warehouse" doesn't find any post with both words.
export const asQuery = (term: string) => (/^[\w]+$/.test(term) ? term : `"${term}"`);
export const jobsHref = (term: string) => `/jobs?q=${encodeURIComponent(asQuery(term))}`;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const wordMatch = (term: string) => new RegExp(`(?<![\\p{L}\\p{N}])${escape(term).replace(/[ -]/g, "[\\s-]+")}(?![\\p{L}\\p{N}])`, "iu");

// The tools a job post names, in the order of the list above.
export const toolsIn = (text: string) => TOOLS.filter((t) => wordMatch(t.name).test(text)).map((t) => t.name);

export type Quote = { before: string; match: string; after: string };
// The sentence a word was found in, cut to fit, split so the word can be marked. Null when the text doesn't hold it.
export function quoteFor(text: string, term: string, max = 180): Quote | null {
  const re = wordMatch(term);
  for (const line of text.split(/\n+|(?<=[.!?])\s+(?=\p{Lu})/u)) {
    const s = line.replace(/^[\s•*\-–·]+/, "").replace(/\s+/g, " ").trim();
    const m = re.exec(s);
    if (!m) continue;
    let from = 0, to = s.length;
    if (s.length > max) {
      const room = Math.max(0, max - m[0].length);
      from = Math.max(0, m.index - Math.floor(room / 2));
      to = Math.min(s.length, from + max);
      from = Math.max(0, to - max);
      if (from > 0) from = Math.min(m.index, s.indexOf(" ", from) + 1 || from);
      if (to < s.length) to = Math.max(m.index + m[0].length, s.lastIndexOf(" ", to));
    }
    return { before: (from > 0 ? "… " : "") + s.slice(from, m.index), match: m[0], after: s.slice(m.index + m[0].length, to) + (to < s.length ? " …" : "") };
  }
  return null;
}

// Jobs from boards whose company name couldn't be read can end up filed under the job board system itself, so a company
// with a system's name is never used as an example on the home page.
export const isSystem = (company: string) => BOARDS.some((b) => b.name.toLowerCase() === company.trim().toLowerCase());

// How much to read into a tool, from how many of a company's posts name it.
export const strength = (posts: number) => (posts >= 5 ? "Strong sign" : posts >= 2 ? "Good sign" : "One mention");
export type StackTool = { name: string; posts: number; quote: Quote | null; job: { title: string; slug: string } };
export type Stack = { company: string; slug: string; logo: string | null; open: number; read: number; tools: StackTool[] };

// The tools a company's posts name, most mentioned first, each with one sentence it was found in. A company's own
// product doesn't count: every Datadog post says Datadog.
export function stackOf(company: string, posts: { title: string; slug: string; description: string | null }[]): StackTool[] {
  const found = new Map<string, StackTool>();
  for (const p of posts) {
    const body = p.description ?? "";
    for (const name of toolsIn(body)) {
      if (company.toLowerCase().includes(name.toLowerCase())) continue;
      const seen = found.get(name);
      if (seen) seen.posts++;
      else found.set(name, { name, posts: 1, quote: quoteFor(body, name), job: { title: p.title, slug: p.slug } });
    }
  }
  return [...found.values()].sort((a, b) => b.posts - a.posts || a.name.localeCompare(b.name));
}
