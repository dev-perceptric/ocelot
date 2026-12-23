// The important change to /terms that people with an account are told about first (Section 10.2). Safe to use on any screen.
// For the next change: a new date and kind here, and new words in termsChange (src/lib/email/templates.ts).
export const NOTICE_KIND = "terms_notice_2027_02";
export const EFFECTIVE = "2027-02-01";
export const EFFECTIVE_DAY = new Date(EFFECTIVE).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });

// Resend's free plan sends 100 emails a day (check), and sign-in codes need some of those.
export const PER_DAY = 80;
const DAY = 86_400_000;
export const sendAt = (n: number, now: Date) => new Date(now.getTime() + Math.floor(n / PER_DAY) * DAY);
// The last email has to go out before the change takes effect. When it can't, move the date first.
export const inTime = (people: number, now: Date) => sendAt(Math.max(people - 1, 0), now) < new Date(EFFECTIVE);
