// Keeps your own copy of the jobs you want. Run it once a day: node job-board.mjs
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const FILTERS = { areas: ["sales"], countries: ["CA"] }; // The jobs you want.
const FILE = "jobs.json"; // This stands in for your database.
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

const saved = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : { lastRun: null, jobs: {} };
const save = () => writeFileSync(FILE, JSON.stringify(saved, null, 2));
const started = Date.now();

// 1. Get the new jobs, going back 2 days further than last time. The first run gets every open job.
const since = saved.lastRun && new Date(saved.lastRun - 2 * 86_400_000).toISOString();
let next = null;
do {
  const page = await call("jobs/search", { ...FILTERS, first_seen_after: since, limit: 100, next });
  for (const job of page.jobs) saved.jobs[job.id] = job;
  save(); // After every page, so you keep what you paid for if something stops it halfway.
  next = page.next;
} while (next);
saved.lastRun = started;

// 2. Check which of your jobs are still open. This is free.
const ids = Object.keys(saved.jobs);
for (let i = 0; i < ids.length; i += 1000) {
  const page = await call("jobs/status", { ids: ids.slice(i, i + 1000) });
  for (const { id, status, closed_at } of page.jobs) {
    if (status === "removed") delete saved.jobs[id];
    else Object.assign(saved.jobs[id], { status, closed_at });
  }
}
save();

const open = Object.values(saved.jobs).filter((job) => job.status === "open");
console.log(`You have ${open.length} open jobs.`);
