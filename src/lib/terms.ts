// What the API can tell about a company from its job posts (docs/m16-jobs-api.md, part 5): the tools it names, what it's
// working on, and what its hiring says. The hourly run looks for these words in every live post (src/lib/ats/terms.ts)
// and saves the result per company. Customers build on the ids, so add to this list and never rename or remove an id.
//
// Left out on purpose: names that are also everyday words (Notion, Rust, Swift, Outreach, Segment, Zoom, Workday as in
// "a normal workday", Scala and Keras, which are common words in Italian and Indonesian), because a wrong answer costs a
// customer more than a missing one. A few are in with a longer form that is safe, such as "Workday HCM". Applicant
// systems are left out too: posts name them in small print.
//
// Plain data with no server imports, so the pages and the tests can load it.

import { TOPIC_GROUPS } from "./home/signals.ts";

export type TermKind = "tool" | "topic" | "signal";
// words: any of these in a post counts, unless it also has one of `not`: "tableau de bord" is French for a dashboard. A
// term with no words is worked out from the jobs themselves (071_company_data.sql).
export type Term = { kind: TermKind; id: string; name: string; group: string; words: string[]; not: string[]; line?: string };

export const termId = (name: string) => name === ".NET" ? "dotnet" : name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

// "Name" is looked for as written. "Name = this | that" is looked for as "this" or "that". "~ those" are its `not` words.
const TOOL_LIST: Record<string, string> = {
  "Sales and marketing": `Salesforce; HubSpot; Shopify; Zendesk; Google Analytics = Google Analytics | GA4; Google Ads = Google Ads | AdWords; ZoomInfo; Braze ~ brazing | solder | to braze | braze copper; Marketo; Salesloft;
    WordPress; Klaviyo; Webflow; Ahrefs; Semrush; Pardot; Mailchimp; Freshdesk; Apollo.io; Sales Navigator; Microsoft Dynamics = Microsoft Dynamics | Dynamics 365; Zoho; Pipedrive;
    Adobe Experience Manager; Adobe Analytics; Adobe Campaign; Optimizely; Contentful; Drupal; Magento = Magento | Adobe Commerce; BigCommerce; WooCommerce; Squarespace;
    Meta Ads = Meta Ads | Facebook Ads; LinkedIn Ads; Google Tag Manager; Google Search Console; Hootsuite; Sprout Social; Eloqua; ActiveCampaign; Customer.io; Mixpanel; Hotjar; 6sense;
    Demandbase; Gainsight; Talkdesk; Five9; Genesys; Twilio; Calendly; DocuSign; PandaDoc; Highspot; Salesforce Marketing Cloud = Marketing Cloud; Gorgias; Yotpo`,
  AI: `Claude ~ Jean Claude | Claude Bernard | Saint Claude; OpenAI; Cursor; ChatGPT; PyTorch; Gemini; TensorFlow; LangChain; GitHub Copilot; Claude Code; Hugging Face; LlamaIndex; Vertex AI; Amazon Bedrock = Amazon Bedrock | AWS Bedrock;
    SageMaker; Azure OpenAI; Microsoft Copilot = Microsoft Copilot | M365 Copilot | Microsoft 365 Copilot; Midjourney; scikit-learn; MLflow; n8n; Zapier; UiPath; Automation Anywhere; Power Automate`,
  Data: `Python; Snowflake; Databricks; Tableau ~ tableau de | tableau des | tableau blanc | tableau électrique; Power BI = Power BI | PowerBI; dbt; Looker; BigQuery; Redshift; SQL Server; MySQL; Oracle Database = Oracle Database | Oracle DB; Apache Airflow; Apache Spark = Apache Spark | PySpark;
    Fivetran; Informatica; Talend; Alteryx; Qlik = Qlik | QlikView | QlikSense; MicroStrategy; Elasticsearch; Redis; DynamoDB; Cassandra; Neo4j; Hadoop; Azure Data Factory; Azure Synapse; Microsoft Fabric;
    Collibra; SPSS; MATLAB; ClickHouse; Teradata; Metabase; ThoughtSpot`,
  "Cloud and code": `AWS = AWS | Amazon Web Services; Azure; Kubernetes; GCP = GCP | Google Cloud; TypeScript; Terraform; Docker; GitHub; PostgreSQL = PostgreSQL | Postgres; Kafka; Datadog; GitLab; MongoDB; Jenkins;
    Java; JavaScript; Node.js = Node.js | NodeJS; Vue.js = Vue.js | VueJS; Angular; Next.js; React Native; Django; FastAPI; Ruby on Rails; Spring Boot; .NET = .NET Core | ASP.NET | .NET Framework | VB.NET; Golang; Kotlin; SwiftUI; PHP; Laravel; GraphQL;
    RabbitMQ; Ansible; Pulumi; Argo CD = Argo CD | ArgoCD; CircleCI; GitHub Actions; Azure DevOps; Bitbucket; Splunk; New Relic; Grafana; Prometheus; PagerDuty; OpenShift; VMware; Cloudflare; Vercel; SonarQube; Selenium; Linux; Unreal Engine`,
  Security: `Okta; CrowdStrike; Palo Alto Networks; Fortinet = Fortinet | FortiGate; SentinelOne; Zscaler; Microsoft Defender; Microsoft Sentinel; Qualys; Rapid7; CyberArk; SailPoint; Vanta; Drata; OneTrust; Proofpoint; Meraki;
    Active Directory; Microsoft Entra = Entra ID | Azure AD | Microsoft Entra; Intune; Jamf; Snyk`,
  "Design and engineering": `Figma; Canva; Adobe Creative Cloud = Adobe Creative Cloud | Adobe Creative Suite; Photoshop; Adobe Illustrator; InDesign; After Effects; Premiere Pro; Cinema 4D; Miro; AutoCAD; Revit; SolidWorks; CATIA; Siemens NX; Ansys;
    Procore; Bluebeam; Primavera = Primavera P6 | Oracle Primavera; SketchUp; Navisworks; Civil 3D; ArcGIS; Fusion 360; Altium; LabVIEW`,
  "Everyday work": `Jira; Slack; Confluence ~ confluence of | la confluence; Asana; Airtable; Microsoft 365 = Microsoft 365 | Office 365; Google Workspace = Google Workspace | G Suite; SharePoint; Microsoft Teams = Microsoft Teams | MS Teams; Monday.com; ClickUp; Smartsheet; Trello;
    Dropbox; Microsoft Project = Microsoft Project | MS Project; Power Apps; Microsoft Excel = Microsoft Excel | MS Excel; ServiceNow; Freshservice; ConnectWise; Citrix`,
  Finance: `SAP; NetSuite; QuickBooks; SAP S/4HANA = S/4HANA | S4HANA | S/4 HANA; SAP Ariba = Ariba; SAP Concur; Oracle ERP = Oracle ERP | Oracle Fusion | Oracle EBS | Oracle E-Business Suite | Oracle Cloud ERP; Infor; Epicor; Odoo; Sage Intacct; Xero;
    Coupa; Workiva; BlackLine; Anaplan; Hyperion; OneStream; Stripe; Adyen; Avalara; JD Edwards; PeopleSoft; Expensify; Bloomberg Terminal`,
  People: `Workday HCM = Workday HCM | Workday HRIS | Workday Financials | Workday Payroll; ADP; UKG = UKG | Kronos; Paycom; Paylocity; Dayforce = Dayforce | Ceridian; SAP SuccessFactors = SuccessFactors; Bullhorn; Culture Amp; Cornerstone OnDemand`,
  Health: `Epic = Epic EMR | Epic EHR | EpicCare | Epic Systems; Cerner = Cerner | Oracle Health; Meditech; athenahealth; eClinicalWorks; Allscripts; PointClickCare; Veeva; Medidata; Pyxis; Omnicell`,
  Operations: `Manhattan WMS = Manhattan WMS | Manhattan Associates; Blue Yonder; Maximo = IBM Maximo | Maximo CMMS | Maximo EAM; Samsara; Allen-Bradley = Allen-Bradley | RSLogix | Studio 5000; TIA Portal; Toast POS; Opera PMS`,
  "Law and learning": `Westlaw; LexisNexis; iManage; NetDocuments; PowerSchool; Moodle`,
};
export const TOOL_TERMS: Term[] = Object.entries(TOOL_LIST).flatMap(([group, list]) => list.split(";").map((x): Term => {
  const [said, not = ""] = x.replace(/\s+/g, " ").split("~"), [name, words = name] = said.split(" = ").map((y) => y.trim());
  const list = (s: string) => s.split("|").map((w) => w.trim()).filter(Boolean);
  return { kind: "tool", id: termId(name), name, group, words: list(words), not: list(not) };
}));

// The site's topics, and the words its signals pages search for besides those.
const MORE_TOPICS: Record<string, string[]> = {
  "Tools they want": ["CMMS", "observability", "applicant tracking system", "expense management"],
  "Kinds of business": ["biotech", "life sciences", "logistics", "renewable energy"],
  "Equipment to run": ["forklift", "HVAC", "preventive maintenance", "fleet management"],
  "Goals and numbers": ["reduce churn", "on-time delivery"],
};
export const TOPIC_TERMS: Term[] = [...TOPIC_GROUPS.map((g) => [g.name, g.topics] as const), ...Object.entries(MORE_TOPICS)]
  .flatMap(([group, topics]) => topics.map((name): Term => ({ kind: "topic", id: termId(name), name, group, words: [name], not: [] })));

const signal = (id: string, name: string, line: string, words: string[] = []): Term => ({ kind: "signal", id, name, group: "Hiring", line, words, not: [] });
const first = (team: string) => `first ${team} hire`;
export const SIGNAL_TERMS: Term[] = [
  signal("growing_team", "Growing team", "10 or more open jobs in one kind of work"),
  signal("new_leader", "New leader", "An open job for a director or an executive"),
  signal("first_hire", "First hire in a team", "A post that calls the job a team's first hire", [...["sales", "marketing", "finance", "engineering", "product", "design", "operations", "HR", "people", "data", "security", "legal"].map(first), "first customer success hire"]),
  signal("opening_new_places", "Opening new places", "A post about a new store or site", ["store openings", "new store opening", "site expansion", "greenfield", "grand opening"]),
  signal("entering_new_markets", "Entering new markets", "A post about selling somewhere new", ["market entry", "international expansion", "EMEA expansion", "APAC expansion", "enter new markets", "new market expansion"]),
  signal("fixing_old_systems", "Fixing old systems", "A post that names old systems or work done by hand", ["legacy systems", "technical debt", "data silos", "manual processes"]),
];

export const TERMS: Term[] = [...TOOL_TERMS, ...TOPIC_TERMS, ...SIGNAL_TERMS];
export const termOf = (kind: TermKind, id: string) => BY_KEY.get(`${kind} ${id}`) ?? null;
const BY_KEY = new Map(TERMS.map((t) => [`${t.kind} ${t.id}`, t]));

// What to look for this hour: words never looked for or changed since, then those from 20 hours ago or more, oldest first.
export function dueTerms(runs: { kind: string; term: string; words: string[]; done_at: string }[], now: number): Term[] {
  const last = new Map(runs.map((r) => [`${r.kind} ${r.term}`, r]));
  const at = (t: Term) => { const r = last.get(`${t.kind} ${t.id}`); return r && r.words.join("|") === [...t.words, ...t.not].join("|") ? Date.parse(r.done_at) : 0; };
  return TERMS.map((t) => ({ t, at: at(t) })).filter((x) => x.at < now - 20 * 3_600_000).sort((a, b) => a.at - b.at).map((x) => x.t);
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const pattern = (word: string) => new RegExp(`(?<![\\p{L}\\p{N}])${escape(word).replace(/[ -]/g, "[\\s-]+")}(?![\\p{L}\\p{N}])`, "iu");
const parts = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
// Looking for 300 names one by one in a page of 100 posts would hold the API up. Only names whose first word is in the
// post at all are checked properly.
const LOOK = TERMS.filter((t) => t.kind !== "signal").flatMap((t) => t.words.map((w) => ({ term: t, start: parts(w)[0], re: pattern(w), not: t.not.map(pattern) })));
// Tools and topics only: a signal is about the whole company.
export function termsIn(text: string): { tools: string[]; topics: string[] } {
  const has = new Set(parts(text));
  const found = new Set<Term>();
  for (const { term, start, re, not } of LOOK) if (!found.has(term) && has.has(start) && re.test(text) && !not.some((x) => x.test(text))) found.add(term);
  const ids = (kind: TermKind) => TERMS.filter((t) => t.kind === kind && found.has(t)).map((t) => t.id);
  return { tools: ids("tool"), topics: ids("topic") };
}
