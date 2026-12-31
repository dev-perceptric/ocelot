// The solutions pages (/solutions and /solutions/[slug]): who the hiring data is for and how each group could use it.
// Copy and searches live here; the page layout is in src/app/(site)/solutions/. Plain data, so tests can check it.
//
// panel: what the live part of the page shows. picks: companies that match a few searches; stack: the tools one company
// names; api: how a post could look inside another product; report: tool counts; jobs: the newest jobs.
// clues: searches from src/lib/home/signals.ts by key, each with the reason it matters to this reader.

export type Panel = "picks" | "stack" | "api" | "report" | "jobs";
export type Solution = {
  slug: string; group: "use" | "business" | "market"; name: string; line: string;
  title: [before: string, marked: string, after?: string]; lede: string; about: string;
  photo: string; alt: string; panel: Panel; panelTitle: string; panelText: string;
  steps: [title: string, text: string][]; cluesTitle: string; clues: [key: string, why: string][];
  faq: [string, string][]; use: string; closing: string; related: string[];
};

export const GROUPS: { key: Solution["group"]; name: string; line: string; all: string }[] = [
  { key: "use", name: "By what you want to do", line: "Start here if you already have a job in mind.", all: "All ways to use it" },
  { key: "business", name: "By your business", line: "See how teams like yours could work with the data.", all: "All businesses" },
  { key: "market", name: "By who you sell to", line: "Clues that fit the kind of companies you know best.", all: "All markets" },
];

export const SOLUTIONS: Solution[] = [
  {
    slug: "find-customers", group: "use", name: "Find customers", line: "Companies that need what you sell",
    title: ["Find customers who", "already need your help"], about: "How to find new customers from live job posts: search the problem you solve, read the post, and reach out while the need is fresh.",
    lede: "When a company hires for a problem, it's telling you what it needs. Search for the problem you solve, and you'll have a list of companies with a real reason to talk.",
    photo: "sales", alt: "Two colleagues talking at a table in a sunny office", panel: "picks",
    panelTitle: "Companies you could write to today", panelText: "Pick a clue to see who matches. The highlighted words come straight from each company's job post.",
    steps: [
      ["Write down the problem you solve", "Use the words your customers use, because those are the words that show up in job posts. \"Demand generation\" will find more than your product's name."],
      ["Look it up and read a few posts", "Reading takes a few minutes and saves you from guessing. You'll see which companies are starting something big and which only mention it."],
      ["Choose the ones that fit", "A short list is easier to do well. Try picking ten companies of the size and place you serve best."],
      ["Write about their work", "Mention what the post says and offer one useful idea. People can tell when a message was written for them."],
    ],
    cluesTitle: "Clues that often lead to a sale", clues: [
      ["first-sales-hire", "A first salesperson usually needs a CRM, a phone tool and a list of people to call."],
      ["demand-generation", "The company wants more customers, so it may need software, content or an agency."],
      ["soc-2", "Security audits come with a deadline, which makes outside help easier to say yes to."],
      ["international-expansion", "New countries bring new needs, from payroll to translation."],
    ],
    faq: [
      ["Do I get email addresses?", "No. Ocelot tells you which company to talk to and why. You can use the contact tool you already have to find the right person."],
      ["Who should I write to?", "Usually the person who will manage the new hire, because the problem is theirs. The job post often says which team the role joins."],
      ["Is it okay to mention the job post?", "Yes, it's public. A friendly line like \"I saw you're hiring for this\" is honest, and it explains why you're writing."],
    ],
    use: "app", closing: "Meet the companies that need you", related: ["enrich-accounts", "agencies", "software"],
  },
  {
    slug: "enrich-accounts", group: "use", name: "Fill in your accounts", line: "Add tools and hiring to your list",
    title: ["Know more about the", "companies on your list"], about: "Add the tools a company uses and the roles it's hiring for to the accounts you already track, read from live job posts.",
    lede: "Your list probably has names and websites. Add the tools each company uses and the people it's hiring, and you'll know who to contact first.",
    photo: "desk", alt: "A smiling woman working on her laptop at a round table", panel: "stack",
    panelTitle: "Try it with a company you know", panelText: "Type a name to see the tools in its open job posts. This works one company at a time today, and whole lists are planned.",
    steps: [
      ["Pick your most important accounts", "Starting with twenty is enough to learn what's useful, and you can add the rest later."],
      ["Look up each one", "Note the tools and the teams that are growing. Each tool shows its source, so you can skip anything that looks doubtful."],
      ["Sort your list", "Put companies that use a tool you work with near the top, since they're the easiest to help."],
      ["Look again next month", "Hiring changes quickly, so a company that was a poor fit in spring may be a good one by summer."],
    ],
    cluesTitle: "Details worth adding", clues: [
      ["salesforce", "Tells you which CRM the sales team works in."],
      ["snowflake", "Shows that the company has a data team, or is building one."],
      ["team-sales", "A growing sales team often means new budget for tools and training."],
      ["erp-implementation", "A big system change can affect every other purchase that year."],
    ],
    faq: [
      ["Can I upload my whole list?", "Not yet. It's one of the things we'd like to build, so please write to us through the request form and tell us how many companies you track. If you write code, our API can already check up to 100 company websites at a time."],
      ["Will it work with my CRM?", "A CRM connection is planned. For now, you can look companies up on this page and copy what you need."],
      ["What if a company isn't found?", "It may have no open jobs on Ocelot right now. That can be useful to know too, because it may not be growing at the moment."],
    ],
    use: "crm", closing: "Bring your account list up to date", related: ["find-customers", "sales-software", "investors"],
  },
  {
    slug: "build-into-your-product", group: "use", name: "Build it into your product", line: "Hiring data under your brand",
    title: ["Put live hiring data", "inside your product"], about: "Show live jobs, company tech stacks and buying signals inside your own software with the Ocelot API, which is open to everyone.",
    lede: "Your customers want to know what other companies are doing. Our API lets your software ask Ocelot for live jobs, and for companies by the tools and topics in their job posts, so you can show both as part of your app. It's open to everyone, and you get 250 free credits a month.",
    photo: "engineering", alt: "A woman writing code at a desk with two screens", panel: "api",
    panelTitle: "From a job post to your screen", panelText: "This is how a real post from DataGrail could look inside another product. The code uses the API's own field names, so you can see what your software would work with. Tools and topics come from the company search.",
    steps: [
      ["Make a free key", "Create an account and you'll have a key right away, so you can see real answers before you plan too much."],
      ["Try the data on this site", "The lookups here show the kind of data the API returns, so you can check the quality before you write any code."],
      ["Test it with a few customers", "It helps to start small, because you'll find out which details people really use."],
      ["Show the source", "Link each fact to its job post. Your customers will trust it more when they can check it themselves."],
    ],
    cluesTitle: "Data you could show", clues: [
      ["team-engineering", "Open roles by team, so people can see where a company is growing."],
      ["aws", "Tools named in job posts, with the sentence they came from."],
      ["generative-ai", "Topics a company is working on, for alerts or scoring."],
      ["first-marketing-hire", "Important first hires, which many sales teams like to hear about early."],
    ],
    faq: [
      ["Is the API open?", "Yes. Anyone with a confirmed email can make an account and a key. You get 250 free credits every month, and you don't need a card."],
      ["Will I be able to use my own branding?", "Yes. You can show the data inside your product with your own look. The API terms and the short guide in the docs say what's allowed, so it helps to read those first."],
      ["Can I read the website automatically instead?", "Please use the API for that. Reading the pages with a script slows the site down for people looking for work, and the API gives you cleaner data."],
    ],
    use: "api", closing: "Start building with a free key", related: ["sales-software", "job-boards", "market-research"],
  },
  {
    slug: "market-research", group: "use", name: "Study a market", line: "What companies use and plan",
    title: ["See where a market", "is heading"], about: "Use live job posts to study a market: which tools companies ask for, which teams are growing and what they're planning.",
    lede: "Companies plan their hiring months ahead, so job posts can show a change before it makes the news. You can count tools, roles and topics across every live job on Ocelot.",
    photo: "meeting", alt: "Two women listening during a meeting", panel: "report",
    panelTitle: "Three quick reports", panelText: "These come from every live job post on Ocelot and are counted once a day.",
    steps: [
      ["Start with one question", "A narrow question gives you a clearer answer. \"Which data tools do companies ask for?\" is easier to study than \"What's new in data?\""],
      ["Compare a few answers", "A number means more next to another one. Look up two or three tools of the same kind and see how far apart they are."],
      ["Read some of the posts", "The numbers tell you how many, and the posts tell you why. Ten posts are usually enough to spot a pattern."],
      ["Write down the date", "These counts change every day, so it helps to note when you looked."],
    ],
    cluesTitle: "Good places to start", clues: [
      ["generative-ai", "How many companies want people who can work with new AI tools."],
      ["team-operations", "Where day-to-day teams are growing."],
      ["sustainability", "Which companies are putting people behind their climate goals."],
      ["databricks", "How often a data tool comes up compared with its rivals."],
    ],
    faq: [
      ["Can I see how numbers changed over time?", "Not yet. Today's counts show live jobs only. Keeping a history is part of our plan, and it's one of the first things we'd like to add."],
      ["Does Ocelot cover every company?", "No. It covers companies whose career pages run on systems we read, so some countries and industries are better covered than others. It's wise to say that when you share a number."],
      ["May I quote these numbers?", "Yes. Please mention Ocelot and the date you looked, so your readers can check it."],
    ],
    use: "datasets", closing: "Ask your own question of the data", related: ["investors", "software", "enrich-accounts"],
  },
  {
    slug: "job-boards", group: "business", name: "Job boards", line: "Fill your board with fresh jobs",
    title: ["Keep your job board", "full and fresh"], about: "Run a job board or newsletter? See how live jobs from company career pages could fill it, and how to find employers who advertise.",
    lede: "People come back to a job board when there's something new to see. You could fill yours with live jobs from company career pages, then take them down when the company does.",
    photo: "boards", alt: "A man working at a computer surrounded by plants", panel: "jobs",
    panelTitle: "New on Ocelot's own board", panelText: "Our board runs on the same data, so this is a fair look at what you'd get.",
    steps: [
      ["Choose your topic", "Boards with a clear focus are easier to remember. Try a role, a place or an industry you know well."],
      ["See how many jobs fit", "Run the search here first. If there are only a few, a weekly newsletter may suit your topic better than a full board."],
      ["Send people to the source", "Link each job to the company's own page, so applications land where the company expects them."],
      ["Get to know the employers", "Companies that post often may like to be featured, and you'll already know who they are."],
    ],
    cluesTitle: "Topics that could fill a board", clues: [
      ["team-healthcare", "Clinics and hospitals hire all year round."],
      ["team-design", "Designers often follow boards made for their field."],
      ["machine-learning", "AI roles have many readers and few good lists."],
      ["sustainability", "People who care about climate work look for boards that gather it."],
    ],
    faq: [
      ["Can I get a feed of jobs today?", "Yes, through our API. Your website can ask for new jobs on a topic each day, and the first 250 credits every month are free."],
      ["What happens when a job closes?", "Ocelot removes it once the company takes it down. Any feed we build would pass that on, so your readers don't apply to closed jobs."],
      ["Isn't Ocelot a job board too?", "Yes, and it will stay one. Small boards with a clear focus reach people that a big general board can miss, so there's room for both."],
    ],
    use: "api", closing: "Give your readers something new", related: ["build-into-your-product", "recruiters", "market-research"],
  },
  {
    slug: "sales-software", group: "business", name: "Sales software", line: "Give your users better timing",
    title: ["Give your users a", "reason to reach out"], about: "Add hiring and tool data to sales software, so users see which companies to contact and why, with a source for each fact.",
    lede: "Most sales tools can tell people who a company is. Hiring data adds what the company is doing this week, which helps your users pick the right moment.",
    photo: "software", alt: "A woman smiling at her desk in front of two screens", panel: "api",
    panelTitle: "What your users could see", panelText: "One real job post, turned into details that a salesperson can use. The API is open to everyone, and this shows how your software could use it.",
    steps: [
      ["Pick one moment that matters", "A new sales leader or a new tool is easy for users to understand. Starting with one keeps your first version simple."],
      ["Show the proof next to it", "Add the sentence from the job post, so your users know what to say when they write."],
      ["Let people choose their topics", "A security company and a design agency care about different clues, so let each team set its own."],
      ["Ask your users what helped", "Their answers will tell you which data is worth paying for."],
    ],
    cluesTitle: "Clues your users may like", clues: [
      ["revops", "Someone new is looking after sales systems and may review them all."],
      ["salesforce", "Helps your users write to teams that work in the same CRM."],
      ["sales-enablement", "The company is putting effort into training its salespeople."],
      ["outbound-sales", "A team that reaches out to new customers needs data and tools to do it."],
    ],
    faq: [
      ["How is this different from a contact database?", "Contact databases are good at telling you who works somewhere. Ocelot looks at what the company is hiring for, so the two fit well together."],
      ["Can we resell the data?", "You can show it to your customers inside your product, and they can export the records they picked. The API terms don't let you sell or pass on the data by itself, such as in a file or an API of your own. If you have something else in mind, write to us and we'll look at it together."],
      ["How would new data reach us?", "Through our API, which is open to everyone. We're also planning files and alerts sent to your system, so let us know which one you'd use first."],
    ],
    use: "api", closing: "Show your users who to call next", related: ["build-into-your-product", "enrich-accounts", "find-customers"],
  },
  {
    slug: "agencies", group: "business", name: "Agencies", line: "Find clients for your services",
    title: ["Find clients who are", "hiring for what you do"], about: "How marketing and sales agencies can find clients from live job posts, and offer help while a company looks for someone.",
    lede: "A company looking for an SEO manager has work that needs doing now. Hiring can take months, and your agency could help while the seat is empty.",
    photo: "agency", alt: "A woman leading a meeting while her team claps", panel: "picks",
    panelTitle: "Companies hiring for agency work", panelText: "Pick a service you offer to see who's looking for that skill today.",
    steps: [
      ["List your services as job titles", "Clients rarely post \"we need an agency.\" They post for a paid ads manager or a content lead, so search for those."],
      ["Look for signs they're open to help", "Some posts mention working with agencies. That tells you the company already sees the value."],
      ["Offer something small first", "A short audit or a two-week project is easier to agree to than a yearly contract, and it lets you show your work."],
      ["Check back when the job closes", "A new marketing lead often reviews every supplier in the first few months, so it's a good time to say hello again."],
    ],
    cluesTitle: "Services and the clues that match", clues: [
      ["seo", "The company wants more visitors from search."],
      ["google-ads", "There's an ad budget, and someone has to manage it."],
      ["lifecycle-marketing", "They want to do more with the customers they already have."],
      ["first-marketing-hire", "Nobody owns marketing yet, so there's a lot to set up."],
    ],
    faq: [
      ["Won't they want an employee instead?", "Often, yes. Many companies still need help until that person starts, and some find that an agency suits them better."],
      ["I run a recruiting agency. Is this for me?", "The page for recruiters will fit you better. Ocelot also has tools for agencies that post jobs for their clients."],
      ["Can I look for clients in my city?", "Yes. Open any clue as a job search, then add a place."],
    ],
    use: "app", closing: "Find your next client", related: ["find-customers", "recruiters", "retail"],
  },
  {
    slug: "recruiters", group: "business", name: "Recruiters", line: "Spot roles you can fill",
    title: ["See who needs the people", "you place"], about: "How recruiters can use live job posts to find companies hiring for the roles they fill, and start more useful conversations.",
    lede: "You know a certain kind of candidate well. Ocelot shows you which companies want that person right now, so you can call with someone in mind.",
    photo: "recruit", alt: "A recruiter with a clipboard listening to a candidate", panel: "picks",
    panelTitle: "Companies hiring this week", panelText: "Pick a field to see companies with open roles and how many jobs each one has.",
    steps: [
      ["Search the roles you fill best", "Your track record matters most here, because you can speak about real candidates."],
      ["Look for companies with many open roles", "A small team trying to fill ten seats often needs help, even if it has its own recruiter."],
      ["Notice jobs that stay open", "A post that has been up for a month may be hard to fill. That's a kind moment to offer a hand."],
      ["Lead with a candidate", "One good profile says more than a list of services, as long as the candidate agrees to be shared."],
    ],
    cluesTitle: "Fields with open roles", clues: [
      ["team-engineering", "Specialist skills that many companies find hard to hire."],
      ["team-sales", "Sales teams often hire several people at once."],
      ["team-healthcare", "Steady demand, and licenses that recruiters know how to check."],
      ["team-finance", "Roles where trust and references matter a lot."],
    ],
    faq: [
      ["Can I see which jobs are from other agencies?", "Jobs posted by agencies that work on Ocelot are labeled, and you can leave them out of a search. Agencies that post through other systems can still appear."],
      ["Can I post my clients' jobs here?", "Yes. Ocelot has agency accounts for posting on behalf of clients."],
      ["Will candidates know I'm looking?", "Candidates' profiles and applications are private, and they're never part of this data. You're only seeing public job posts."],
    ],
    use: "app", closing: "Call with the right person in mind", related: ["agencies", "staffing", "job-boards"],
  },
  {
    slug: "investors", group: "business", name: "Investors", line: "Follow how companies grow",
    title: ["Follow companies by", "how they hire"], about: "How investors can use live job posts to follow portfolio companies, compare competitors and spot growth early.",
    lede: "Hiring is one of the few things a private company does in public. It can tell you which team is growing, which country is next and what's being built.",
    photo: "invest", alt: "A smiling man in a dark suit", panel: "picks",
    panelTitle: "Signs of a company growing up", panelText: "Pick a clue to see companies that mention it in a job that's open today.",
    steps: [
      ["Make a list of companies to follow", "Include the ones you own, the ones you like and their closest rivals, so you have something to compare."],
      ["See which teams are growing", "Many sales roles can mean a product is ready to sell. Many engineering roles can mean it's still being built."],
      ["Read the senior roles closely", "A first finance leader or a new country manager often comes before a big step."],
      ["Ask the founders about it", "Treat it as a good question to raise. A job post can show a plan, and the founders can tell you the story."],
    ],
    cluesTitle: "Changes worth noticing", clues: [
      ["first-finance-hire", "The company may be getting ready for a new round or stricter reporting."],
      ["international-expansion", "Growth at home is going well enough to try somewhere new."],
      ["mergers-and-acquisitions", "Someone is being hired to buy companies or join them together."],
      ["product-led-growth", "The product is expected to bring in customers by itself."],
    ],
    faq: [
      ["Can I follow a company over time?", "Today you can see what's open now. Alerts and history are planned, so please tell us if they'd help you."],
      ["Does fewer jobs mean trouble?", "Not by itself. A company may have filled its roles, or paused for a season. It's a reason to ask, and it's rarely the whole answer."],
      ["Is this investment advice?", "No. It's public information about hiring, and it's one small piece of any decision."],
    ],
    use: "webhooks", closing: "See growth while it's happening", related: ["market-research", "enrich-accounts", "software"],
  },
  {
    slug: "software", group: "market", name: "Software", line: "Sell to teams by the tools they run",
    title: ["Sell to software teams", "by the tools they run"], about: "Find software companies by the cloud, data and developer tools in their job posts, and match your product to their setup.",
    lede: "Software teams list their tools in detail when they hire, because new engineers need to know them. That makes it easy to see where your product would fit.",
    photo: "couch", alt: "Three colleagues laughing on a couch with their laptops", panel: "picks",
    panelTitle: "Teams and their tools", panelText: "Pick a tool to see companies that name it in an open job.",
    steps: [
      ["Start with the tool you connect to", "If your product works with Kubernetes, teams that run it are the natural place to begin."],
      ["Check what sits around it", "Each match shows a few other tools from the same post, so you can see how your product would fit in."],
      ["Speak to the right team", "Platform, security and data teams have different worries. The job title tells you which one you're reading about."],
      ["Keep it technical and short", "Engineers tend to like a clear example or a link to your docs more than a long pitch."],
    ],
    cluesTitle: "Clues in software teams", clues: [
      ["kubernetes", "The team runs its own services and cares about uptime."],
      ["datadog", "They already pay to watch their systems, so reliability matters to them."],
      ["cloud-migration", "Systems are moving, and many choices are open again."],
      ["zero-trust", "Security is being rebuilt from the ground up."],
    ],
    faq: [
      ["Do job posts list every tool?", "No. They list what a new person needs to know, so small helper tools are often missing."],
      ["Can I search for a tool that isn't on your list?", "Yes. Type any name into the lookup and it will search every job post for you."],
      ["How do I tell a user from a wish?", "Read the sentence. \"You'll run our Kubernetes clusters\" is a clear yes, while \"Kubernetes is a plus\" could go either way."],
    ],
    use: "app", closing: "Find teams your product fits", related: ["find-customers", "financial-services", "market-research"],
  },
  {
    slug: "staffing", group: "market", name: "Staffing and HR", line: "Sell to agencies and HR companies",
    title: ["Sell to companies that", "help others hire"], about: "Find staffing, recruiting and HR companies that are growing, from the jobs they post for their own teams.",
    lede: "Staffing and HR companies grow by adding people of their own. When they hire, you can see what they're building and whether your product or service would help.",
    photo: "blazer", alt: "A smiling woman in a dark blazer", panel: "picks",
    panelTitle: "HR companies hiring for their own teams", panelText: "Pick a team to see which HR and recruiting companies are adding to it.",
    steps: [
      ["Look at the team that's growing", "More salespeople means the company wants new clients. More engineers means it's building its own software."],
      ["Separate their jobs from their clients'", "Agencies also post jobs for the companies they serve. Read the post to see whose role it is before you write."],
      ["Think about busy seasons", "Many staffing teams are stretched before the holidays and in early spring, so a tool that saves time is welcome then."],
      ["Talk about time saved", "These teams are measured on how fast they fill roles, so show how you'd help with that."],
    ],
    cluesTitle: "Clues in staffing and HR", clues: [
      ["team-sales-hr", "The company is looking for more clients of its own."],
      ["team-engineering-hr", "It's building or improving its software."],
      ["team-customer_success-hr", "More clients need looking after, which is a sign of growth."],
      ["workforce-planning", "A company in any field is thinking about who it needs next, which is good news for HR suppliers."],
    ],
    faq: [
      ["How do you know a company is in HR?", "Some companies on Ocelot have an industry, either chosen by them or matched from public details. Many don't have one yet, so this list is only a part of the market."],
      ["Can I find agencies that use a certain system?", "Try typing the system's name into the tool lookup. Smaller systems may only have a few matches."],
      ["Is this the page for recruiters?", "This one is for people who sell to staffing companies. If you place candidates yourself, the page for recruiters will help you more."],
    ],
    use: "app", closing: "Meet growing HR companies", related: ["recruiters", "agencies", "software"],
  },
  {
    slug: "financial-services", group: "market", name: "Financial services", line: "Sell to banks, insurers and fintechs",
    title: ["Sell to banks, insurers", "and fintechs"], about: "Find banks, insurers and fintech companies working on compliance, fraud and customer checks, from their live job posts.",
    lede: "Financial companies have rules to follow and money to protect, and they hire people for both. Their job posts name the rule or the risk they're working on.",
    photo: "check", alt: "A smiling man in glasses and a checked jacket", panel: "picks",
    panelTitle: "Work happening in finance", panelText: "Pick a topic to see companies hiring for it. KYC is short for \"know your customer,\" the checks a bank does before it opens an account.",
    steps: [
      ["Search the rule by its name", "Finance teams use exact terms, so \"SOX compliance\" will serve you better than \"accounting help.\""],
      ["See who owns the problem", "Risk, legal and engineering teams may all be hiring for the same project. The job title shows who leads it."],
      ["Plan for a longer sale", "Banks check suppliers carefully, and it can take months. Starting early gives you time to answer their questions."],
      ["Bring your own proof", "Have your security documents ready, because you'll usually be asked for them in the first few calls."],
    ],
    cluesTitle: "Clues in financial services", clues: [
      ["kyc", "Customer checks are growing, which often calls for new tools or extra people."],
      ["fraud-prevention", "The company is putting people on the problem, so it may welcome better tools."],
      ["sox-compliance", "The company reports to investors, or is getting ready to."],
      ["finra", "It works with investments in the United States and has to train and license its people."],
    ],
    faq: [
      ["Are these only banks?", "No. Other companies handle payments and customer checks too, so you'll see software and retail names here. Check the company before you reach out."],
      ["What about insurers?", "Many mention fraud prevention and data tools. You can also add the insurance industry to any job search."],
      ["Do you cover banks outside the United States?", "Yes, though coverage varies by country. Try \"KYC\" with a country added."],
    ],
    use: "app", closing: "Reach finance teams at the right time", related: ["software", "find-customers", "healthcare"],
  },
  {
    slug: "healthcare", group: "market", name: "Healthcare", line: "Sell to hospitals, clinics and labs",
    title: ["Sell to hospitals,", "clinics and labs"], about: "Find hospitals, clinics, health tech and research companies by the systems and projects in their live job posts.",
    lede: "Healthcare teams describe their systems and projects closely when they hire, because the work affects patients. That gives you a clear view of what they need.",
    photo: "pair", alt: "Two women talking over a red laptop", panel: "picks",
    panelTitle: "Work happening in healthcare", panelText: "Pick a topic to see who's hiring for it today.",
    steps: [
      ["Learn who you're looking at", "A hospital, a health app and a drug company buy in very different ways. The job post usually makes it clear."],
      ["Search the system or the study", "Terms like \"electronic health records\" and \"clinical trials\" are used widely, so they find a lot."],
      ["Respect the rules", "In the United States, HIPAA protects patient information. Say early on how your product handles it, and you'll save everyone time."],
      ["Be patient and useful", "Care teams are busy. A short note about one problem has a better chance of being read."],
    ],
    cluesTitle: "Clues in healthcare", clues: [
      ["hipaa", "The company handles patient information and has to protect it."],
      ["electronic-health-records", "A records system is being set up, changed or supported."],
      ["clinical-trials", "Research is under way, with studies to run and data to collect."],
      ["fhir", "Systems are being connected, using the standard way to share health data."],
    ],
    faq: [
      ["Does HIPAA only show up at healthcare companies?", "No. Software and insurance companies mention it too, because they work with healthcare. That can make them good customers as well."],
      ["Do you use any patient data?", "Never. The hiring data on Ocelot comes from public job posts, and those describe roles at a company."],
      ["Can I search for one kind of clinic?", "Yes. Type the specialty into the job search, such as \"dental,\" and add a place."],
    ],
    use: "app", closing: "Find care teams you can help", related: ["financial-services", "find-customers", "recruiters"],
  },
  {
    slug: "retail", group: "market", name: "Retail and online shops", line: "Sell to stores by how they sell",
    title: ["Sell to shops by", "how they sell"], about: "Find retailers and online shops by the store systems, marketing tools and plans in their live job posts.",
    lede: "Some shops live online, some have a hundred stores, and many are working on both. Their job posts tell you which, along with the tools behind the counter.",
    photo: "apron", alt: "A smiling shop owner in a denim apron", panel: "picks",
    panelTitle: "Shops and the tools behind them", panelText: "Pick a tool or a topic to see who mentions it. POS stands for \"point of sale,\" the system at the checkout.",
    steps: [
      ["Find out how they sell", "Shopify points to an online shop. POS systems point to stores. Seeing both tells you the company has to connect them."],
      ["Work with the calendar", "Retail teams are usually very busy before the holidays. Late winter is often a calmer time to talk."],
      ["Look at the marketing tools", "A shop hiring for Klaviyo cares about email, so you know where its attention is."],
      ["Show results in their terms", "Sales per visit or fewer returns will mean more to a shop than a list of features."],
    ],
    cluesTitle: "Clues in retail", clues: [
      ["shopify", "The shop sells online and often uses many small apps."],
      ["pos-systems", "There are stores with checkouts to support."],
      ["omnichannel", "The company wants its shop, site and app to work as one."],
      ["klaviyo", "Email and text marketing are a big part of how it sells."],
    ],
    faq: [
      ["Why do I see agencies and software companies too?", "They work with shops, so they mention the same tools. Reading the sentence usually tells you which one you're looking at."],
      ["Can I look for one kind of shop?", "Yes. Search for a word like \"footwear\" or \"grocery\" in the job search, then add a place."],
      ["Do small shops show up?", "Some do, if they hire through a career page we read. Many small shops hire in person, so they won't appear here."],
    ],
    use: "app", closing: "Find shops you can help grow", related: ["agencies", "find-customers", "enrich-accounts"],
  },
];

export const solutionBySlug = (slug: string) => SOLUTIONS.find((s) => s.slug === slug) ?? null;
