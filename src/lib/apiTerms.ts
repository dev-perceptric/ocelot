// The API terms at /terms/api. Safe to use on any screen.

// The day of the newest version, and .2 for the second one of that day. Everyone who ticks the box is saved with it, and the database only takes this one, so
// a new version changes data_terms_version() in a new migration too (tests/apiTerms.test.ts checks that they match).
export const TERMS_VERSION = "2026-12-23.2";
export const TERMS_DAY = new Date(TERMS_VERSION.slice(0, 10)).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });

// Perceptric LLC's registered address, for section 1.
export const ADDRESS = "16192 Coastal Highway, Lewes, DE 19958, USA";

// What the database gets: the version when the box is ticked, and nothing when it isn't. The form sends the version it
// showed, so someone with an old page open is asked to look at the new terms.
export const agreedTo = (form: FormData) => (typeof form.get("terms") === "string" && form.get("terms") ? String(form.get("terms")) : undefined);
