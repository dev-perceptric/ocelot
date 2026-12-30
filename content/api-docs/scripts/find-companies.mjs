// Saves a list of companies you can open in a spreadsheet: node find-companies.mjs
import { writeFileSync } from "node:fs";

const FILTERS = { tools: ["salesforce"], countries: ["CA"], areas: ["sales"] }; // Who you're looking for.
const MOST = 50; // Stop after this many companies. Each new one costs 3 credits.
const API = "https://api.joinocelot.com/v1";
const sleep = (seconds) => new Promise((go) => setTimeout(go, seconds * 1000));

// Makes one call. When Ocelot asks to wait, it waits and tries again.
async function call(path, body) {
  for (let tries = 1; ; tries++) {
    const response = await fetch(`${API}/${path}`, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${process.env.OCELOT_API_KEY}` },
      body: body && JSON.stringify(body),
    });
    const answer = await response.json();
    await sleep(0.5); // Free accounts can make 2 calls a second.
    if (response.ok) return answer;
    const wait = Number(response.headers.get("retry-after"));
    if (!wait || wait > 60 || tries === 5) throw new Error(answer.error.message);
    await sleep(wait);
  }
}

const { count } = await call("companies/count", FILTERS);
console.log(`${count} companies fit. Getting up to ${MOST} of them.`);

// The first tool, topic or signal you asked for that the company has, by its id or its name.
const asked = ["tools", "all_tools", "topics", "signals"].flatMap((name) => FILTERS[name] ?? []).map((x) => x.toLowerCase());
const reason = (company) => [...company.tools, ...company.topics, ...company.signals].find((x) => asked.includes(x.id) || asked.includes(x.name.toLowerCase()));

const rows = [["Company", "Website", "Open jobs", "Why it's here", "What the job post says", "Job post"]];
let next = null, got = 0;
do {
  const page = await call("companies/search", { ...FILTERS, limit: Math.min(100, MOST - got), next });
  for (const company of page.companies) {
    const why = reason(company), job = why?.job ?? company.matching_job;
    rows.push([company.name, company.website, company.open_jobs, why?.name, why?.quote, job?.url]);
  }
  got += page.companies.length;
  next = page.next;
} while (next && got < MOST);

const cell = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
writeFileSync("companies.csv", "\ufeff" + rows.map((row) => row.map(cell).join(",")).join("\n")); // \ufeff helps Excel show accents.
console.log(`Saved ${got} companies in companies.csv.`);
