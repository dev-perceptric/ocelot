// Tells you when a company starts naming a tool. Run it once a day: node watch-companies.mjs
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const TOOLS = ["salesforce", "hubspot"]; // The tools to watch for, by id.
const FILTERS = { countries: ["US", "CA"] };
const FILE = "told.json"; // What you've already heard about.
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

const told = new Set(existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : []);
const since = new Date(Date.now() - 3 * 86_400_000).toISOString();

let next = null;
do {
  const page = await call("companies/search", { ...FILTERS, tools: TOOLS, new_since: since, limit: 100, next });
  for (const company of page.companies) {
    for (const tool of company.tools) {
      const key = `${company.id} ${tool.id}`;
      if (!TOOLS.includes(tool.id) || tool.first_seen_at <= since || told.has(key)) continue;
      console.log(`${company.name} started naming ${tool.name}: ${tool.job?.url}`); // Send an email or a chat message here.
      told.add(key);
    }
  }
  next = page.next;
} while (next);
writeFileSync(FILE, JSON.stringify([...told]));
