// The docs' pages, in the order of their menu. Each one's words are in content/api-docs/<slug>.md, and the first is index.md.
export type DocPage = { slug: string; menu: string; title: string; about: string };
export type DocGroup = { name: string; pages: DocPage[] };

export const GROUPS: DocGroup[] = [
  { name: "Get started", pages: [
    { slug: "", menu: "Overview", title: "Ocelot API docs", about: "Get live jobs and company data into your own software. Guides, every call and filter, and examples you can copy." },
    { slug: "quickstart", menu: "Your first jobs", title: "Get your first jobs in 5 minutes", about: "Make a key, count jobs for free, and get your first jobs and companies from the Ocelot API." },
    { slug: "keys", menu: "Your key", title: "Use your API key", about: "How to make an Ocelot API key, send it with each call, keep it safe and replace it." },
    { slug: "credits", menu: "Credits", title: "Understand credits", about: "What uses credits, what's free, and how long they last on the Ocelot API." },
  ] },
  { name: "Basics", pages: [
    { slug: "paging", menu: "Paging", title: "Get more than one page", about: "How to get every job or company in a search, page by page, without paying twice." },
    { slug: "limits", menu: "Limits", title: "Stay within the limits", about: "How many calls you can make to the Ocelot API, and what to do when you reach a limit." },
    { slug: "errors", menu: "Errors", title: "Handle errors", about: "Every error the Ocelot API can give, what it means and how to fix it." },
    { slug: "openapi", menu: "Postman and AI tools", title: "Use OpenAPI, Postman and AI assistants", about: "Set up Postman, a code generator or an AI assistant with the Ocelot API's own files." },
    { slug: "changes", menu: "Changes", title: "See what has changed", about: "What stays the same in the Ocelot API, what may be added, and the list of changes." },
  ] },
  { name: "Guides", pages: [
    { slug: "job-board", menu: "Keep a job board up to date", title: "Keep a job board up to date", about: "A script that brings in new jobs each day and marks the closed ones, in JavaScript and Python." },
    { slug: "find-companies", menu: "Find companies to sell to", title: "Find companies to sell to", about: "Build a list of companies by the tools and projects in their job posts, and open it in a spreadsheet." },
    { slug: "watch-companies", menu: "Watch for new tools", title: "Watch for new tools and signals", about: "Hear about it when a company starts naming a tool or begins a new project." },
    { slug: "look-up-companies", menu: "Look up your companies", title: "Look up companies you know", about: "Match the companies in your CRM by their website, and add what their job posts say." },
  ] },
  { name: "Jobs", pages: [
    { slug: "search-jobs", menu: "Search jobs", title: "Search jobs", about: "POST /v1/jobs/search: every filter, the answer, and examples in curl, JavaScript and Python." },
    { slug: "count-jobs", menu: "Count jobs", title: "Count jobs", about: "POST /v1/jobs/count: see how many jobs fit before you pay for them." },
    { slug: "get-job", menu: "Get one job", title: "Get one job", about: "GET /v1/jobs/{id}: one job by its id, open or closed." },
    { slug: "job-status", menu: "Check job status", title: "Check job status", about: "POST /v1/jobs/status: check whether up to 1,000 of your jobs are still open, for free." },
    { slug: "job-fields", menu: "What a job looks like", title: "What a job looks like", about: "Every field of a job in the Ocelot API, what it means and when it's empty." },
  ] },
  { name: "Companies", pages: [
    { slug: "search-companies", menu: "Search companies", title: "Search companies", about: "POST /v1/companies/search: find companies by tool, topic, signal and who they're hiring." },
    { slug: "count-companies", menu: "Count companies", title: "Count companies", about: "POST /v1/companies/count: see how many companies fit before you pay for them." },
    { slug: "companies-by-website", menu: "Find companies by website", title: "Find companies by website", about: "POST /v1/companies/by-website: turn up to 100 websites into companies, with their tools and signals." },
    { slug: "get-company", menu: "Get one company", title: "Get one company", about: "GET /v1/companies/{id}: one company, with the sentence behind each tool and topic." },
    { slug: "find-company", menu: "Find a company by name", title: "Find a company by name", about: "GET /v1/companies: turn a company's name into its id, for free." },
    { slug: "company-fields", menu: "What a company looks like", title: "What a company looks like", about: "Every field of a company in the Ocelot API, what it means and when it's empty." },
  ] },
  { name: "Lists and account", pages: [
    { slug: "lists", menu: "Get the lists", title: "Get the lists", about: "GET /v1/lists: every country, city, role, tool and topic the filters accept." },
    { slug: "get-credits", menu: "Get your credits", title: "Get your credits", about: "GET /v1/credits: what you have left, when it ends and what you used each day." },
  ] },
  { name: "The data", pages: [
    { slug: "tools-and-topics", menu: "Tools, topics and signals", title: "Tools, topics and signals", about: "Every tool, topic and signal you can search for in the Ocelot API, with its id." },
    { slug: "places-and-words", menu: "Places and job words", title: "Places and job words", about: "The countries, cities, states, areas, roles and industries you can use in filters." },
    { slug: "about-the-data", menu: "Where the data comes from", title: "Where the data comes from", about: "How Ocelot gets its jobs and company data, how fresh it is, and what it can't tell you." },
    { slug: "using-the-data", menu: "What you can do with it", title: "What you can do with the data", about: "What you can build with Ocelot's jobs and company data, what isn't allowed, and what to do when a job is removed." },
  ] },
];
export const PAGES = GROUPS.flatMap((g) => g.pages);
export const pageAt = (slug: string) => PAGES.find((p) => p.slug === slug) ?? null;
export const pathOf = (slug: string) => (slug ? `/docs/api/${slug}` : "/docs/api");
export const textPathOf = (slug: string) => `/docs/api/${slug || "overview"}.md`;
