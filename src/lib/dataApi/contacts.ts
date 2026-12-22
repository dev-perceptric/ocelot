// Takes email addresses and phone numbers out of job text before the jobs API sends it (docs/m16-jobs-api.md).
// Pay, dates, posting numbers and links look a lot like phone numbers, so each kind of number has its own rule.
// The examples in tests/dataApi.test.ts come from real job posts.

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
const SPELLED = /[A-Za-z0-9._%+-]+ ?[[(] ?at ?[\])] ?[A-Za-z0-9-]+(?:(?:\.| ?[[(] ?dot ?[\])] ?)[A-Za-z0-9-]+)+/gi;
const LINK = /((?:https?:\/\/|www\.)\S+)/i;

const PLUS = /(?<![\w+])\+\d(?:[ \u00a0().\-–/]{0,3}\d){7,14}/g; // +49 (0)171 717 2996
const NORTH_AMERICA = /(?<![\w.,$€£-])(?:1[ .-])?(?:\(\d{3}\) ?|\d{3}[ .-])\d{3}[ .-]\d{4}(?![\w-]|[.,]\d)/g; // (916) 944-2077
const LEADING_ZERO = /(?<![\w.,$€£/-])(?:\(0\d{1,5}\)|0\d{1,5})(?: ?[-–/ \u00a0] ?\d{2,8}){1,5}(?![\w:]|[.,]\d)/g; // 0437 079 112
const SAID = /(\b(?:tel|tél|telefon\w*|telephone|phone|mobile?|cell|fon|fax|whatsapp|call|sms)\b[^\d\n+]{0,20})(\(?\d(?:[ \u00a0().\-–/]{0,3}\d){6,13})(?![\w]|[.,]\d)/gi; // Tel: 555 1234 567
const DATE = /^\d{1,2}[-/ ]\d{1,2}[-/ ]\d{4}|^\d{4} ?[-–/] ?\d{4}$/;
const GONE = "[phone removed]";
const digits = (s: string) => s.replace(/\D/g, "").length;

const withoutPhones = (text: string) => text
  .replace(PLUS, GONE)
  .replace(NORTH_AMERICA, GONE)
  .replace(LEADING_ZERO, (m) => (digits(m) >= 9 && digits(m) <= 13 && !DATE.test(m) ? GONE : m))
  .replace(SAID, (m, before: string, number: string) => (DATE.test(number) ? m : before + GONE));

export function withoutContacts(text: string): string {
  const clean = text.replace(EMAIL, "[email removed]").replace(SPELLED, "[email removed]");
  // Links stay whole: their numbers are page ids. Splitting on a group puts them at the odd places.
  return clean.split(new RegExp(LINK, "gi")).map((part, i) => (i % 2 ? part : withoutPhones(part))).join("");
}
