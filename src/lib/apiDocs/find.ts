import type { Found } from "./content.ts";

// Every word has to be somewhere in a result. Those with the words in their own name come first, then pages, then the names
// of filters and fields, then headings.
const flat = (s: string) => s.toLowerCase().replace(/[_\-/{}`"']+/g, " ").replace(/\s+/g, " ").trim();
export function find(all: Found[], q: string, most = 12): Found[] {
  const asked = flat(q), words = asked.split(" ").filter(Boolean);
  if (!words.length) return [];
  return all.flatMap((f, i) => {
    const name = flat(f.t), rest = `${name} ${flat(f.p)} ${flat(f.w)}`;
    if (!words.every((w) => rest.includes(w))) return [];
    const how = name === asked ? 0 : name.startsWith(asked) ? 1 : words.every((w) => name.includes(w)) ? 2 : 3;
    return [{ f, score: how * 10 + f.r, i }];
  }).sort((a, b) => a.score - b.score || a.i - b.i).slice(0, most).map((x) => x.f);
}
