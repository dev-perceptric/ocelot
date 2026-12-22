// Reads the docs' own files (content/api-docs): headings, paragraphs, lists, tables, code and {{parts}} that are filled in
// from spec.ts. It covers what those files use and nothing else. Plain functions, so tests can load them.
export type Inline = { kind: "text" | "code" | "bold"; text: string } | { kind: "link"; text: string; href: string };
export type Block =
  | { kind: "heading"; level: 2 | 3; id: string; text: string }
  | { kind: "text"; text: string }
  | { kind: "list"; ordered: boolean; items: string[] }
  | { kind: "table"; right: boolean[]; head: string[]; rows: string[][] }
  | { kind: "code"; lang: string; title: string; code: string }
  | { kind: "part"; name: string; arg: string };

export const slugOf = (text: string) => text.toLowerCase().replace(/[`'’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const cells = (line: string) => line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());

export function parse(source: string, fill: Record<string, string | number> = {}): Block[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n"), blocks: Block[] = [];
  const filled = (s: string) => s.replace(/\{\{(\w+)\}\}/g, (all, k: string) => { if (!(k in fill)) throw new Error(`Nothing to put in ${all}`); return String(fill[k]); });
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    const fence = /^```(\w*)(?: title="(.*)")?$/.exec(line);
    if (fence) {
      const from = i + 1;
      while (++i < lines.length && lines[i] !== "```");
      blocks.push({ kind: "code", lang: fence[1], title: fence[2] ?? "", code: lines.slice(from, i).join("\n") });
      continue;
    }
    const part = /^\{\{([\w-]+)(?: (.+))?\}\}$/.exec(line);
    if (part) { blocks.push({ kind: "part", name: part[1], arg: part[2] ?? "" }); continue; }
    const heading = /^(##|###) (.+)$/.exec(line);
    if (heading) { const text = filled(heading[2]); blocks.push({ kind: "heading", level: heading[1].length as 2 | 3, id: slugOf(text), text }); continue; }
    if (/^#|^>|^\s+\S/.test(line)) throw new Error(`This isn't something the docs can show: ${line}`);
    if (line.startsWith("|")) {
      const head = cells(filled(line)), right = cells(lines[++i]).map((c) => c.endsWith(":")), rows: string[][] = [];
      while (lines[i + 1]?.startsWith("|")) rows.push(cells(filled(lines[++i])));
      blocks.push({ kind: "table", right, head, rows });
      continue;
    }
    const mark = /^(?:- |\d+\. )/;
    if (mark.test(line)) {
      const items = [filled(line.replace(mark, ""))];
      while (mark.test(lines[i + 1] ?? "")) items.push(filled(lines[++i].replace(mark, "")));
      blocks.push({ kind: "list", ordered: /^\d/.test(line), items });
      continue;
    }
    blocks.push({ kind: "text", text: filled(line) });
  }
  return blocks;
}

export function inline(text: string): Inline[] {
  const out: Inline[] = [];
  let at = 0;
  for (const m of text.matchAll(/`([^`]+)`|\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)|(hello@joinocelot\.com)/g)) {
    if (m.index > at) out.push({ kind: "text", text: text.slice(at, m.index) });
    if (m[1]) out.push({ kind: "code", text: m[1] });
    else if (m[2]) out.push({ kind: "bold", text: m[2] });
    else if (m[3]) out.push({ kind: "link", text: m[3], href: m[4] });
    else out.push({ kind: "link", text: m[5], href: `mailto:${m[5]}` });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ kind: "text", text: text.slice(at) });
  return out;
}
export const plain = (text: string) => inline(text).map((p) => p.text).join("");
