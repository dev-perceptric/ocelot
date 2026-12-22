// The signals pages (/signals and /signals/[slug]): each clue a job post can give, why it helps and what to do with it.
// Copy and searches live here; the page layout is in src/app/(site)/signals/. Plain data, so tests can check it.
//
// clues: searches from src/lib/home/signals.ts by key. The page shows the companies that match them now. The one page
// with panel "stack" shows the tools one company names instead.

export type SignalGroup = "tools" | "hiring" | "plans";
export type SignalPage = {
  slug: string; group: SignalGroup; name: string; line: string; title: [before: string, marked: string]; lede: string;
  means: string; panel?: "stack"; clues: string[]; panelText: string;
  why: string; act: [title: string, text: string][]; opener: string; careful: string;
  photo: string; alt: string; related: string[]; solution: string;
};

export const SIGNAL_GROUPS: { key: SignalGroup; name: string; short: string; line: string }[] = [
  { key: "tools", name: "Tools a company uses", short: "The software its job posts name", line: "Job posts name the software a new person will work with. That tells you what a company already has, and where your product could fit." },
  { key: "hiring", name: "Who a company is hiring", short: "The teams, leaders and places it's adding", line: "Every open job is a decision about where to grow. The roles a company adds show which team has a budget and a reason to act." },
  { key: "plans", name: "What a company is working on", short: "The projects and problems it describes", line: "Companies explain their projects and problems to the people they want to hire. You can read the same words before you reach out." },
];

export const SIGNAL_PAGES: SignalPage[] = [
  {
    slug: "uses-a-competitor", group: "tools", name: "Uses a competitor", line: "The company already works with a product like yours.",
    title: ["Find companies that", "use a competitor"], lede: "A company that works with a product like yours already knows why it matters. You can skip the basics and talk about what would work better for them.",
    means: "There may already be a budget for this kind of tool.", clues: ["salesforce", "hubspot", "zendesk", "datadog"],
    panelText: "Pick a product you compete with to see who names it in an open job. These four are examples, and the tool lookup has many more.",
    why: "Someone at this company has already made the case for a tool like yours and found the money for it. Their job post can also tell you how they use it, so you'll know whether switching would be a small change or a big project.",
    act: [["See how deep it goes", "Look up the company to see how many posts name the tool. A tool in one post is easier to replace than a tool in twenty."], ["Lead with the switch", "Moving is the part people worry about most, so explain how you'd bring their data and team across."], ["Be kind about the other product", "The person reading may have chosen it. Say what it does well, then show the one thing you do better."]],
    opener: "I saw your team works with Salesforce. Some sales teams come to us when they need simpler reports, and I'd be glad to show you what the move looks like.",
    careful: "\"Zendesk or similar\" describes a skill, and the company may use something else. Read the sentence before you mention the tool.",
    photo: "sales", alt: "Two colleagues talking at a table in a sunny office", related: ["uses-a-tool-widely", "buys-your-kind-of-tool", "new-leader"], solution: "find-customers",
  },
  {
    slug: "works-with-your-product", group: "tools", name: "Works with your product", line: "The company names a tool that yours connects to.",
    title: ["Find companies whose tools", "work with yours"], lede: "If your product connects to Slack or Snowflake, the companies using them can start faster and get more from it. Their job posts show you who they are.",
    means: "Your product could fit into the setup they have.", clues: ["snowflake", "shopify", "slack", "jira"],
    panelText: "Pick a tool you connect to and see which companies mention it today.",
    why: "New software is easier to say yes to when it fits with what's already there. A connection they can use on the first day saves them a project, and it gives you a clear way to explain your product.",
    act: [["Start with your best connection", "Choose the one your happiest customers use, because you already know the story it tells."], ["Show it working", "A short video of both tools together is easier to understand than a list of features."], ["Ask the partner", "Many software companies have a partner page or a marketplace, and being listed there helps people trust you."]],
    opener: "I noticed your data team works in Snowflake. Our product reads from it directly, so there's nothing to copy or set up twice.",
    careful: "A tool can belong to one team only. The job title tells you which team to write to.",
    photo: "software", alt: "A woman smiling at her desk in front of two screens", related: ["right-foundation", "hires-for-a-tool", "uses-a-competitor"], solution: "sales-software",
  },
  {
    slug: "right-foundation", group: "tools", name: "Has the right foundation", line: "The company runs a system your product builds on.",
    title: ["Find companies with", "the right foundation"], lede: "Some products only make sense once another system is in place. Look for that system first, and you'll spend your time on companies that are ready for you.",
    means: "They may have what your product needs to work.", clues: ["kubernetes", "aws", "databricks", "sap"],
    panelText: "Pick a base system to see which companies name it in an open job.",
    why: "One system often creates the need for the next. For example, a company running Kubernetes, which manages software across many servers, will usually want a way to watch it and keep it safe.",
    act: [["List what you depend on", "Write down the systems your best customers had before they bought from you. Those are the ones to search for."], ["Think about timing", "A company that's new to a system often needs help sooner than one that has run it for years."], ["Talk about what comes next", "Explain the problems teams tend to meet after setting it up, because they may be about to meet them."]],
    opener: "It looks like your team runs Kubernetes. Teams often find costs hard to follow after the first year, and that's the part we help with.",
    careful: "The big cloud systems show up in thousands of posts, so add a place, a role or an industry to get a list you can use.",
    photo: "engineering", alt: "A woman writing code at a desk with two screens", related: ["works-with-your-product", "big-project", "uses-a-tool-widely"], solution: "software",
  },
  {
    slug: "buys-your-kind-of-tool", group: "tools", name: "Buys your kind of tool", line: "The company uses tools of the same type as yours.",
    title: ["Find companies that", "buy your kind of tool"], lede: "You don't have to know which exact product a company chose. If it uses anything of the same type, it already sees the value in what you make.",
    means: "They probably see the value in this type of tool.", clues: ["tableau", "power-bi", "looker", "google-analytics"],
    panelText: "These four all help companies read their numbers. Pick one to see who mentions it.",
    why: "Explaining a whole new type of product takes time. A company that already uses one knows the words and has likely compared a few options, so your first talk can be about what they still miss.",
    act: [["Search the whole type", "Look up four or five products of the same kind, because each one brings a different set of companies."], ["Notice when there are two", "A company that names two tools for one job may be moving between them, or may never have agreed on one."], ["Ask what's missing", "People enjoy talking about the thing their tool can't do, and the answer tells you whether you can help."]],
    opener: "I saw that your analysts use both Tableau and Power BI. Is that by choice, or are you hoping to bring them together?",
    careful: "Large companies often have a different tool in every team, so one mention won't tell you what the rest of the company uses.",
    photo: "consult", alt: "A woman explaining a plan on a whiteboard", related: ["uses-a-competitor", "names-your-category", "uses-a-tool-widely"], solution: "market-research",
  },
  {
    slug: "hires-for-a-tool", group: "tools", name: "Hires for one tool", line: "The company wants someone to run or build on a tool.",
    title: ["Find companies hiring", "for one tool"], lede: "When a job is all about one tool, the company is putting real effort into it. That's a good moment for add-ons, training or a pair of expert hands.",
    means: "There's likely an active project around that tool.", clues: ["salesforce-administrator", "salesforce-developer", "sap-consultant", "netsuite-administrator"],
    panelText: "Pick a role to see which companies mention it in a job that's open today.",
    why: "A passing mention shows that a tool exists. A whole job for it shows that someone is about to spend their working days on it, and the first months are when they choose helpers and extra software.",
    act: [["Offer help for the gap", "It can take months to find the right person, so a consultant or agency can keep things moving until then."], ["Come back after the hire", "The new person will want to make a difference early. A useful idea in their first weeks is often welcome."], ["Read the task list", "It usually says what's broken or being built, and that's your best way into the conversation."]],
    opener: "I saw you're looking for a Salesforce administrator. If the to-do list is growing in the meantime, we could take a few items off it.",
    careful: "Some posts name the role as someone the new person will work with. In that case the company already has one.",
    photo: "code", alt: "Someone writing code on a laptop next to two more screens", related: ["works-with-your-product", "hires-your-buyer", "big-project"], solution: "agencies",
  },
  {
    slug: "uses-a-tool-widely", group: "tools", name: "Uses a tool widely", line: "Many of the company's job posts name the same tool.",
    title: ["See how much a company", "relies on a tool"], lede: "One mention is a clue, and twenty are close to proof. Count how many of a company's posts name a tool, and you'll see how much of its work depends on it.",
    means: "The tool is probably part of daily work.", panel: "stack", clues: ["aws", "salesforce", "python", "snowflake"],
    panelText: "Type a company's name to see the tools in its newest job posts, with a count for each one.",
    why: "How widely a tool is used changes what you should offer. A company with one tool in every team may want help managing it. A company that names it once may still be deciding.",
    act: [["Count before you call", "Five or more posts is a strong sign, and it lets you speak about the tool with confidence."], ["Look at which teams name it", "Sales jobs and engineering jobs can mention the same tool for very different reasons."], ["Match your offer to the size", "Wide use suits training, support and cost savings. Light use suits a simple starting offer."]],
    opener: "Snowflake seems to come up in most of your data roles. Teams at that stage often ask us about keeping costs steady, so I thought I'd say hello.",
    careful: "A company with only a few open jobs won't show many mentions, even if it uses the tool every day.",
    photo: "desk", alt: "A smiling woman working on her laptop at a round table", related: ["uses-a-competitor", "right-foundation", "works-with-your-product"], solution: "enrich-accounts",
  },
  {
    slug: "hires-your-buyer", group: "hiring", name: "Hires your buyer", line: "The company is adding the person who'd use what you sell.",
    title: ["Find companies hiring", "the person who'd use it"], lede: "Think about who uses your product every day. When a company opens that role, the work is about to get an owner, and that person will need good tools.",
    means: "Someone may soon own the problem you solve.", clues: ["role-sales_ops", "role-marketing_ops", "role-support", "role-devops"],
    panelText: "Pick a role to see which companies want one now. DevOps and SRE are the people who keep software running.",
    why: "New people look at everything with fresh eyes. They ask why things are done a certain way, and they often have room to change them. If you've been helpful before they start, you may be one of the first names they hear.",
    act: [["Write to the manager now", "The manager feels the gap today and can tell you what the new person will be asked to fix."], ["Say hello when they start", "A short welcome with one useful guide is a kind way to meet someone in a new job."], ["Keep it about their first months", "They'll want early wins, so show how your product helps them get one."]],
    opener: "I saw you're hiring for sales operations. We put together a short checklist for people starting in that role. Would it help if I sent it over?",
    careful: "Job titles vary a lot between companies. Read what the person will do, and you'll know whether they'd be your buyer.",
    photo: "recruit", alt: "A recruiter with a clipboard listening to a candidate", related: ["new-leader", "first-hire", "growing-team"], solution: "find-customers",
  },
  {
    slug: "first-hire", group: "hiring", name: "First hire in a team", line: "The company is starting a team it never had.",
    title: ["Find companies making", "their first hire"], lede: "The first salesperson, the first marketer, the first finance lead. Each one starts with an empty desk and a long list of things to set up.",
    means: "A new team may need everything from scratch.", clues: ["first-sales-hire", "first-marketing-hire", "first-finance-hire"],
    panelText: "Pick a team to see who's hiring its first person. These lists are short, which makes them easy to work through.",
    why: "There's nothing to replace and nobody defending an old choice. The first person in a team usually picks the tools, the process and the outside help, and those choices tend to last for years.",
    act: [["Offer a starter kit", "A template or a simple plan helps someone who's building alone, and they'll remember where it came from."], ["Keep the first step small", "A new team often has a modest budget, so a low starting price or a trial is easier to accept."], ["Speak to the founder", "Before the hire is made, the founder is usually doing that job, and they know exactly what's missing."]],
    opener: "I saw you're hiring your first salesperson. We've helped other founders set up that first month, and I'm happy to share the plan we use.",
    careful: "Some posts ask for someone who has been a first hire before, and \"first\" can also mean the first in one country. Read the sentence to see which one it is.",
    photo: "hired", alt: "A smiling man resting his head on his hand", related: ["hires-your-buyer", "growing-team", "entering-new-markets"], solution: "agencies",
  },
  {
    slug: "growing-team", group: "hiring", name: "Growing team", line: "The company has many open jobs in one kind of work.",
    title: ["Find companies with", "a growing team"], lede: "A company adding many people to one team has decided where it wants to grow. More people means more tools and training, plus new problems to solve.",
    means: "Growing teams often have a budget and a lot to do.", clues: ["team-sales", "team-engineering", "team-healthcare", "team-operations"],
    panelText: "Pick a type of work to see who's hiring. The number next to each company is all of its open jobs.",
    why: "What works for five people often breaks at twenty. A team growing quickly runs into that sooner than it expects, so it's usually open to anything that saves time or helps new people settle in.",
    act: [["Open the company page", "It lists every open job, so you can see which team is growing the most."], ["Talk about what growth breaks", "Name one thing that gets harder with more people, such as training or handing work over."], ["Compare with its size", "Ten open jobs is a lot for a company of fifty, and very normal for a company of five thousand."]],
    opener: "It looks like your sales team is growing quickly. How are you getting new people ready for their first calls?",
    careful: "Some companies always have many jobs open because people leave often. Reading a few posts helps you tell the difference.",
    photo: "team", alt: "Four people talking around a table in a bright office", related: ["new-leader", "hires-your-buyer", "opening-new-places"], solution: "recruiters",
  },
  {
    slug: "new-leader", group: "hiring", name: "New leader", line: "The company is looking for a director or an executive.",
    title: ["Find companies bringing in", "a new leader"], lede: "A new head of sales or finance rarely keeps everything the same. Knowing that the role is open gives you time to be useful before they arrive.",
    means: "Plans and suppliers may soon be reviewed.", clues: ["leaders-sales", "leaders-marketing", "leaders-engineering", "leaders-finance"],
    panelText: "Pick a team to see which companies are looking for a director or an executive to lead in it.",
    why: "Leaders are hired to change something. In their first months they often review the team, the budget and the tools, and they tend to bring in names they already trust.",
    act: [["Note the opening and check back", "When the job leaves the list, someone may have been hired. That's a good time to look for the news."], ["Read what they're asked to do", "Leadership posts often describe the company's plan for the year in plain words."], ["Bring a point of view", "Leaders hear many sales talks. One clear idea about their market will stand out more."]],
    opener: "I saw you're looking for a new sales leader. We've seen what helps in the first ninety days, and I'd be glad to share it with whoever joins.",
    careful: "At some large companies, \"director\" is a common title with a small team. The post will say who reports to them.",
    photo: "invest", alt: "A smiling man in a dark suit", related: ["hires-your-buyer", "growing-team", "big-project"], solution: "investors",
  },
  {
    slug: "opening-new-places", group: "hiring", name: "Opening new places", line: "The company is hiring for a new store or site.",
    title: ["Find companies", "opening new places"], lede: "A new store or site needs a lot at once, from furniture to phones to people. Job posts often mention it months before the doors open.",
    means: "A new place may need people and equipment.", clues: ["store-openings", "new-store-opening", "site-expansion", "greenfield"],
    panelText: "Pick a phrase to see who mentions it. \"Greenfield\" means building something new on an empty site, and software teams use the word too.",
    why: "Opening day doesn't move easily, so the people in charge need suppliers who can deliver on time. If you help with one opening and it goes well, you may be asked back for the next.",
    act: [["Find the place", "The job post names the city, so you can offer something local or plan a visit."], ["Work back from opening day", "Ask when they open, then suggest what should be ready by when. It shows you've done this before."], ["Ask about the next one", "Companies that open one site often have a list of others."]],
    opener: "I saw you're hiring for a store opening. We help new shops get their checkouts running before the first day. When do you open?",
    careful: "Some posts mention past openings as experience they'd like. Look for a date or a place to be sure.",
    photo: "apron", alt: "A smiling shop owner in a denim apron", related: ["entering-new-markets", "equipment-to-run", "growing-team"], solution: "retail",
  },
  {
    slug: "entering-new-markets", group: "hiring", name: "Entering new markets", line: "The company is preparing to sell somewhere new.",
    title: ["Find companies", "entering new markets"], lede: "Selling in a new country brings new languages, laws and customers. Companies hire for it early, and they often need outside help too.",
    means: "They may need local help and new suppliers.", clues: ["international-expansion", "market-entry", "localization", "emea-expansion"],
    panelText: "Pick a phrase to see who's working on it. EMEA is short for Europe, the Middle East and Africa.",
    why: "A company in a new market starts without contacts or local knowledge. Things it does well at home, such as payroll or support, have to be set up again, so a supplier who knows the place is worth a lot.",
    act: [["Say what you know about the place", "One helpful fact about the local market shows more than a page about your company."], ["Offer to connect people", "An introduction to a local accountant or partner costs you little and builds trust."], ["Think about language", "If you can help in the local language, mention it early."]],
    opener: "I saw you're hiring for your move into Europe. We've helped other teams with their first months there, and I'd be happy to share what surprised them.",
    careful: "Localization, which means adapting a product for another language or country, can also be everyday work at a global company.",
    photo: "walk", alt: "Three women laughing as they walk through a city", related: ["opening-new-places", "first-hire", "rules-to-meet"], solution: "investors",
  },
  {
    slug: "problem-you-solve", group: "plans", name: "Has the problem you solve", line: "The company describes a problem in its own words.",
    title: ["Find companies with", "the problem you solve"], lede: "Job posts are surprisingly open about what isn't working. Search for the problem, and you'll find companies that have already decided to fix it.",
    means: "They may know the problem and want it fixed.", clues: ["data-silos", "legacy-systems", "technical-debt", "manual-processes"],
    panelText: "Pick a problem to see who mentions it. \"Data silos\" are records stuck in separate systems, and \"technical debt\" is old code that slows a team down.",
    why: "You don't have to convince anyone that the problem exists, because they wrote it down. You also get the words they use for it, which makes your message sound familiar.",
    act: [["Collect your customers' words", "Look through old emails and support notes for how people describe the problem, then search for those phrases."], ["Repeat their words back", "Use the phrase from the post, so they can tell you've read it."], ["Share one fix", "Offer a small idea they could try without you. It shows how you think, and it's a nice thing to receive."]],
    opener: "Your job post mentions replacing manual processes in finance. We've helped a few teams with that, and the first step is usually smaller than people expect.",
    careful: "Look at whether the company has the problem, or helps its own customers with it. Consultants often write about both.",
    photo: "marketing", alt: "A man in glasses explaining an idea over his laptop", related: ["names-your-category", "goals-and-numbers", "big-project"], solution: "find-customers",
  },
  {
    slug: "names-your-category", group: "plans", name: "Names your kind of product", line: "The company mentions the type of product you sell.",
    title: ["Find companies that name", "your kind of product"], lede: "Sometimes a post mentions a type of tool without naming a brand. The company knows what it needs, and it may still be choosing which one.",
    means: "They know this type of product and may want one.", clues: ["cmms", "observability", "applicant-tracking-system", "expense-management"],
    panelText: "Pick a type of product to see who mentions it. A CMMS is software for planning repairs, and observability means watching how systems behave.",
    why: "People who use the name of a category have usually read about it and compared a few options. That puts them further along than someone who only feels the problem.",
    act: [["Search the short and long names", "People write both \"ATS\" and \"applicant tracking system,\" and each search finds different posts."], ["Help them choose", "A fair comparison that includes your competitors is useful, and people trust you more for it."], ["Check for a brand name", "Look the company up in the tool lookup. If a product shows up there, they may have chosen already."]],
    opener: "I saw that your maintenance team is looking at a CMMS. We wrote a short guide to choosing one, and it covers other products too. Would you like it?",
    careful: "A post that asks for experience with a type of tool often means the company has one already.",
    photo: "meeting", alt: "Two women listening during a meeting", related: ["problem-you-solve", "buys-your-kind-of-tool", "uses-a-competitor"], solution: "sales-software",
  },
  {
    slug: "rules-to-meet", group: "plans", name: "Rules to meet", line: "The company is working on an audit or a law.",
    title: ["Find companies with", "rules to meet"], lede: "Audits and privacy laws come with dates that can't be missed. When a company hires for one, it usually needs help from outside as well.",
    means: "There may be an audit or a deadline ahead.", clues: ["soc-2", "hipaa", "iso-27001", "gdpr"],
    panelText: "Pick a rule to see who mentions it. SOC 2 and ISO 27001 are security checks, HIPAA covers US patient data, and GDPR is Europe's privacy law.",
    why: "A rule changes the question from whether to act to how soon. The company's own customers may be waiting for the result, so there's a real cost to being late.",
    act: [["Ask about the date", "Everything else depends on it, and it tells you whether you can truly help in time."], ["Make the work smaller", "Show which parts you'd take off their hands, because most people doing this have another job too."], ["Have your own papers ready", "A company checking its security will check yours, so prepare your documents first."]],
    opener: "I saw your team is getting ready for SOC 2. We have a list of the documents auditors ask for most often. Shall I send it?",
    careful: "GDPR also appears in the privacy note at the bottom of many European posts. Read the sentence to see if it's part of the job.",
    photo: "check", alt: "A smiling man in glasses and a checked jacket", related: ["big-project", "works-in-your-field", "entering-new-markets"], solution: "financial-services",
  },
  {
    slug: "big-project", group: "plans", name: "Big project", line: "The company is starting a change that takes months.",
    title: ["Find companies starting", "a big project"], lede: "Moving to the cloud or replacing the main business system takes months and touches many teams. Few companies do it alone, so there's room for you to help.",
    means: "Many buying choices may open up at once.", clues: ["cloud-migration", "erp-implementation", "digital-transformation", "mergers-and-acquisitions"],
    panelText: "Pick a project to see who's hiring for it. An ERP is the system a company runs its money, stock and orders on.",
    why: "A big project has a leader, a budget and an end date. It also makes a company look again at tools it hasn't questioned for years, including ones that have little to do with the project.",
    act: [["Find out what stage it's at", "Early on they need advice, in the middle they need hands, and near the end they need training."], ["Choose one piece", "Offer to own a small part completely. It's easier to agree to than a role in the whole thing."], ["Write to the project lead", "The job post often says who's in charge, or at least which team."]],
    opener: "I read that you're moving more of your work to the cloud. Cleaning up the old data is often the slow part, and it's the only thing we do.",
    careful: "\"Digital transformation\" is a favorite phrase in company introductions. Look for a system, a date or a team name next to it.",
    photo: "lunch", alt: "Three colleagues chatting over lunch", related: ["rules-to-meet", "hires-for-a-tool", "new-leader"], solution: "software",
  },
  {
    slug: "works-in-your-field", group: "plans", name: "Works in your field", line: "The company uses the words of the industry you serve.",
    title: ["Find companies that", "work in your field"], lede: "Industry labels can be too wide to help. The words inside a job post show what a company really does, so you can find the ones you know how to serve.",
    means: "They may do the kind of work you know well.", clues: ["biotech", "life-sciences", "logistics", "renewable-energy"],
    panelText: "Pick a field to see which companies mention it in an open job.",
    why: "People like to work with someone who knows their world. If you've served similar companies, you already understand their busy seasons and worries, and that comes across in the first message.",
    act: [["Use words only insiders use", "A narrow term like \"cold chain\" finds better matches than a wide one like \"food.\""], ["Mention someone similar", "If a customer has agreed to be named, a company like theirs is the best example you can give."], ["Combine it with another signal", "Your field plus a growing team or a new rule gives you a short list with good timing."]],
    opener: "We work with a few biotech teams your size, and the same question about lab records keeps coming up. Is that on your mind too?",
    careful: "Suppliers use the same words as the companies they serve. Check whether you've found a biotech company or someone who sells to one.",
    photo: "pair", alt: "Two women talking over a red laptop", related: ["rules-to-meet", "equipment-to-run", "names-your-category"], solution: "healthcare",
  },
  {
    slug: "equipment-to-run", group: "plans", name: "Equipment to run", line: "The company hires people to work with machines.",
    title: ["Find companies with", "equipment to run"], lede: "Warehouses, factories and buildings rarely talk about what they need online. Their job posts do, because the people they hire will work with the machines.",
    means: "There may be machines to supply or repair.", clues: ["forklift", "hvac", "preventive-maintenance", "fleet-management"],
    panelText: "Pick a kind of equipment to see who mentions it. HVAC means heating, cooling and air systems.",
    why: "These companies can be hard to find with software-focused tools, so they hear from fewer sellers. A job post shows which site has the equipment, and often which shift works with it.",
    act: [["Look at the location", "The job is usually at the site itself, so you know where to send someone."], ["Call as well as write", "People who run a site are often away from a desk, and a short call may suit them better."], ["Talk about safety and downtime", "Those are two things they're measured on, along with cost."]],
    opener: "I saw you're hiring forklift drivers in Leeds. We service trucks in that area and can usually come the same week. Who looks after yours?",
    careful: "A staffing company may have posted the job for someone else, so check whose site it is.",
    photo: "boards", alt: "A man working at a computer surrounded by plants", related: ["opening-new-places", "growing-team", "works-in-your-field"], solution: "staffing",
  },
  {
    slug: "goals-and-numbers", group: "plans", name: "Goals and numbers", line: "The company names the number a team has to improve.",
    title: ["Find companies by", "the goals they set"], lede: "A job post often says how success will be measured. If your product helps with that number, you know what to talk about from the first line.",
    means: "Someone may be judged on this number.", clues: ["net-revenue-retention", "reduce-churn", "on-time-delivery", "conversion-rate-optimization"],
    panelText: "Pick a goal to see who names it. Net revenue retention is how much existing customers spend compared with a year ago, and churn is customers leaving.",
    why: "People pay attention to the number on their own review. When you link your product to it, the talk is about their results, and it's easier for them to explain the cost to their manager.",
    act: [["Use their number", "If the post says \"on-time delivery,\" use those words, even if you'd call it something else."], ["Bring an honest example", "Tell them what changed for a similar customer and how long it took."], ["Offer to help them measure it", "Many teams aren't sure where they stand today, so a simple way to check is a good first step."]],
    opener: "Your job post says the team is working on on-time delivery. How do you measure it today? I have a simple sheet I can share.",
    careful: "Some posts list every number a team might look at. One that's named near the top usually matters most.",
    photo: "couch", alt: "Three colleagues laughing on a couch with their laptops", related: ["problem-you-solve", "hires-your-buyer", "names-your-category"], solution: "market-research",
  },
];

// Signals that need something Ocelot doesn't have yet. The hub says so and points to early access; they have no page.
// Other people for the top and the middle of each page, so nobody shows up twice on one page.
export const FACES: { photo: string; alt: string }[] = [
  { photo: "heroR", alt: "A smiling man talking with a colleague in an office" }, { photo: "blazer", alt: "A smiling woman in a dark blazer" },
  { photo: "agency", alt: "A woman leading a meeting while her team claps" }, { photo: "heroL", alt: "A woman smiling as she works on her laptop" },
  { photo: "remote", alt: "A woman smiling at her phone in a room full of plants" }, { photo: "design", alt: "Someone working at a wide desk with a camera beside them" },
  { photo: "faq", alt: "A woman laughing during a meeting" },
];
export function facesFor(slug: string) {
  const i = Math.max(0, SIGNAL_PAGES.findIndex((s) => s.slug === slug));
  return { top: FACES[i % FACES.length], middle: FACES[(i + 3) % FACES.length] };
}

export const PLANNED: { name: string; line: string }[] = [
  { name: "Job that's hard to fill", line: "A role that has been open for months. We need a longer history to show this fairly." },
  { name: "Leader has started", line: "A senior job that closed because someone was hired. We need to keep closed jobs for longer." },
  { name: "Hiring slows down", line: "A team with fewer open jobs than last quarter. This needs numbers from earlier months." },
  { name: "No tool yet", line: "A company that has never named a tool like yours. An empty result isn't proof, so we want to be careful with it." },
  { name: "Past customer is back", line: "Someone you used to work with starts hiring again. You'd need to be able to add your own list first." },
];

export const signalPage = (slug: string) => SIGNAL_PAGES.find((s) => s.slug === slug) ?? null;
