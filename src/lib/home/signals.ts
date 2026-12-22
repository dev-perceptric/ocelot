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
export const toolLogo = (name: string) => TOOLS.find((t) => t.name === name)?.logo ?? null;

export const TOPICS = ["machine learning", "GDPR", "HIPAA", "demand generation", "SEO", "SOC 2", "ISO 27001", "localization",
  "data warehouse", "outbound sales", "penetration testing", "lifecycle marketing", "account-based marketing"];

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
export type Pick = { key: string; label: string; q?: string; category?: string };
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
export const pickByKey = (key: string | null | undefined): Pick | null => KINDS.flatMap((k) => k.picks).find((p) => p.key === key) ?? null;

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
