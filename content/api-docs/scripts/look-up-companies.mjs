// Finds companies you already know, and shows the tools they name: node look-up-companies.mjs
const COMPANIES = [
  { name: "Example Co.", website: "example.com" },
  { name: "Another Company", website: "another.example" },
];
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

const domain = (website) => (website ?? "").toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];

for (const wanted of COMPANIES) {
  // Looking up a name is free. Many companies share one, so the website decides.
  const { companies } = await call(`companies?q=${encodeURIComponent(wanted.name)}`);
  const match = companies.find((c) => c.website && domain(c.website) === domain(wanted.website));
  if (!match) {
    console.log(`${wanted.name}: no match. Ocelot found ${companies.length} with a similar name.`);
    continue;
  }
  const { company } = await call(`companies/${match.id}`); // 3 credits, then free for 90 days.
  console.log(`${company.name}: ${company.tools.map((t) => t.name).join(", ") || "no tools named yet"}`);
}
