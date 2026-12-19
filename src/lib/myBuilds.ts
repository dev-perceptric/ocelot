import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { cityCountry, countryName, placeName } from "@/lib/places";
import { prefillResume, type ResumeData } from "@/lib/resumeBuilder";
import { LANGUAGES } from "@/lib/taxonomy";

const LETTER_COUNTRIES = new Set(["US", "CA"]);

// A new builder form, started from the person's profile (docs/m11-resume-builder.md). Letter paper in the US and
// Canada, A4 elsewhere.
export async function startingResume(supabase: Awaited<ReturnType<typeof createClient>>, userId: string, email: string): Promise<ResumeData> {
  const { data: p } = await supabase.from("profiles").select("full_name, headline, phone, city, links, languages").eq("id", userId).maybeSingle();
  const country = p?.city ? cityCountry(p.city) : null;
  const links = (Array.isArray(p?.links) ? p.links : []) as { url?: string }[];
  const langName = new Map(LANGUAGES.map((l) => [l.code, l.name]));
  return prefillResume({
    name: p?.full_name, email, phone: p?.phone, headline: p?.headline,
    city: p?.city ? [placeName(p.city), country ? countryName(country) : ""].filter(Boolean).join(", ") : "",
    links: links.map((l) => (l.url ?? "").replace(/^https?:\/\/(www\.)?/i, "")),
    languages: (p?.languages ?? []).map((c: string) => langName.get(c) ?? ""),
  }, !country || LETTER_COUNTRIES.has(country) ? "letter" : "a4");
}
