// The early access form (docs/m13-data-homepage.md): what people can ask for, and the checks before it's saved.
export const USES = [
  { key: "app", label: "Search in the app" },
  { key: "api", label: "API" },
  { key: "datasets", label: "Datasets (files to download)" },
  { key: "webhooks", label: "Alerts sent to my own system" },
  { key: "crm", label: "Send companies to my CRM" },
  { key: "assistant", label: "Ask from an AI assistant" },
] as const;
export type Use = (typeof USES)[number]["key"];
export const isUse = (v: unknown): v is Use => USES.some((u) => u.key === v);
export const labelOfUse = (key: string) => USES.find((u) => u.key === key)?.label ?? key;

export type Ask = { email: string; company: string | null; uses: Use[]; note: string | null };
export function readAsk(form: FormData): { ask: Ask } | { error: string } {
  const text = (name: string, max: number) => String(form.get(name) ?? "").trim().slice(0, max) || null;
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!email) return { error: "Add your email, so we can tell you when it's ready." };
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Check your email address. It should look like name@company.com." };
  return { ask: { email, company: text("company", 120), uses: [...new Set(form.getAll("uses").filter(isUse))], note: text("note", 1000) } };
}
