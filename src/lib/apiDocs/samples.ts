// The same call in curl, JavaScript and Python, for the docs. tests/e2e/docs.cjs runs all three against the real API.
import { API, type Call } from "./spec.ts";

export type Sample = { lang: "bash" | "js" | "python"; label: string; code: string };
const word = /^[A-Za-z_]\w*$/;

// JSON the way a person would write it: short lists and small objects stay on one line. `as` picks each language's own words.
export function pretty(v: unknown, as: "json" | "js" | "python" = "json", pad = "", wide = 90): string {
  if (v === null) return as === "python" ? "None" : "null";
  if (typeof v === "boolean") return as === "python" ? (v ? "True" : "False") : String(v);
  if (typeof v !== "object") return JSON.stringify(v);
  const list = Array.isArray(v);
  const parts = list ? v.map((x) => pretty(x, as, `${pad}  `, wide)) : Object.entries(v).map(([k, x]) => `${as === "js" && word.test(k) ? k : JSON.stringify(k)}: ${pretty(x, as, `${pad}  `, wide)}`);
  if (!parts.length) return list ? "[]" : "{}";
  const line = list ? `[${parts.join(", ")}]` : `{ ${parts.join(", ")} }`;
  if (!line.includes("\n") && pad.length + line.length <= wide && (list || pad)) return as === "python" && !list ? `{${parts.join(", ")}}` : line;
  return `${list ? "[" : "{"}\n${parts.map((p) => `${pad}  ${p}`).join(",\n")}${as === "json" ? "" : ","}\n${pad}${list ? "]" : "}"}`;
}

// Where the call goes. The id in the address stands for one the reader fills in.
export const address = (c: Call, fill: Record<string, string> = {}) =>
  `${API}${c.path.replace(/\{(\w+)\}/g, (_, k: string) => fill[k] ?? (c.path.startsWith("/jobs") ? "JOB_ID" : "COMPANY_ID"))}${c.asks ? `?${c.asks.name}=${encodeURIComponent(String(c.asks.example))}` : ""}`;

export function samples(c: Call, send: Record<string, unknown> | undefined = c.send, fill: Record<string, string> = {}): Sample[] {
  const url = address(c, fill), what = c.gives[0].name;
  return [
    { lang: "bash", label: "curl", code: `curl ${url.includes("?") ? `"${url}"` : url} \\\n  -H "Authorization: Bearer $OCELOT_API_KEY"${send ? ` \\\n  -d '${pretty(send, "json", "  ")}'` : ""}` },
    { lang: "js", label: "JavaScript", code: `const response = await fetch("${url}", {${send ? '\n  method: "POST",' : ""}\n  headers: { Authorization: \`Bearer \${process.env.OCELOT_API_KEY}\` },${send ? `\n  body: JSON.stringify(${pretty(send, "js", "  ")}),` : ""}\n});
const answer = await response.json();
if (!response.ok) throw new Error(answer.error.message);

console.log(answer.${what});` },
    { lang: "python", label: "Python", code: `import os
import requests

response = requests.${send ? "post" : "get"}(
    "${url}",
    headers={"Authorization": f"Bearer {os.environ['OCELOT_API_KEY']}"},${send ? `\n    json=${pretty(send, "python", "    ").replaceAll("\n      ", "\n        ")},` : ""}
)
answer = response.json()
if not response.ok:
    raise SystemExit(answer["error"]["message"])

print(answer["${what}"])` },
  ];
}
