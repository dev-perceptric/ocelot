// Finds companies you already know by their website, and shows the tools they name: node look-up-companies.mjs
const WEBSITES = ["example.com", "another.example"];
const API = "https://api.joinocelot.com/v1";
const sleep = (seconds) => new Promise((go) => setTimeout(go, seconds * 1000));

// Makes one call. When Ocelot asks to wait, it waits and tries again.
async function call(path, body) {
  for (let tries = 1; ; tries++) {
    const response = await fetch(`${API}/${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.OCELOT_API_KEY}` },
      body: JSON.stringify(body),
    });
    const answer = await response.json();
    await sleep(0.5); // Free accounts can make 2 calls a second.
    if (response.ok) return answer;
    const wait = Number(response.headers.get("retry-after"));
    if (!wait || wait > 60 || tries === 5) throw new Error(answer.error.message);
    await sleep(wait);
  }
}

// 100 websites at a time. Each company costs 3 credits, then it's free for 90 days.
for (let from = 0; from < WEBSITES.length; from += 100) {
  const { companies, unknown } = await call("companies/by-website", { websites: WEBSITES.slice(from, from + 100) });
  for (const company of companies) {
    console.log(`${company.name}: ${company.tools.map((t) => t.name).join(", ") || "no tools named yet"}`);
  }
  for (const website of unknown) console.log(`${website}: no match`);
}
