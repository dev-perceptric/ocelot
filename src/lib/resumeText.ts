// Reads the words in an uploaded résumé so Ocelot can suggest the job areas it's for. No AI and no outside service:
// a Word file is a zip holding word/document.xml; a PDF's text sits in its page streams. Many PDFs store text as font
// glyph numbers that can't be read without the font, so for those nothing is found and the file name decides.
// Plain functions, so tests can load them; the server runs them right after checking an upload.

import { inflateRawSync, inflateSync } from "node:zlib";
import { guessCategory } from "./ats/normalize.ts";

const MAX_OUT = 5 * 1024 * 1024; // never unpack more than 5 MB from one part of a file

// ---------- Word (.docx) ----------

// The bytes of one file inside a zip, or null.
export function unzipEntry(zip: Uint8Array, wanted: string): Uint8Array | null {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  // The end-of-directory record is in the last 64 KB.
  let end = -1;
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 65_557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { end = i; break; }
  }
  if (end < 0) return null;
  const count = view.getUint16(end + 10, true);
  let p = view.getUint32(end + 16, true);
  for (let n = 0; n < count && p + 46 <= zip.length; n++) {
    if (view.getUint32(p, true) !== 0x02014b50) return null;
    const method = view.getUint16(p + 10, true);
    const size = view.getUint32(p + 20, true);
    const nameLen = view.getUint16(p + 28, true);
    const extraLen = view.getUint16(p + 30, true);
    const commentLen = view.getUint16(p + 32, true);
    const local = view.getUint32(p + 42, true);
    const name = new TextDecoder().decode(zip.subarray(p + 46, p + 46 + nameLen));
    if (name === wanted && local + 30 <= zip.length) {
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const data = zip.subarray(start, start + size);
      try {
        if (method === 0) return data;
        if (method === 8) return new Uint8Array(inflateRawSync(data, { maxOutputLength: MAX_OUT }));
      } catch {
        return null;
      }
      return null;
    }
    p += 46 + nameLen + extraLen + commentLen;
  }
  return null;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

export function docxText(bytes: Uint8Array): string {
  const xml = unzipEntry(bytes, "word/document.xml");
  if (!xml) return "";
  return new TextDecoder().decode(xml)
    .replace(/<\/w:p>|<w:br\/>|<w:cr\/>/g, "\n")
    .replace(/<w:tab\/>/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&(amp|lt|gt|quot|apos);/g, (_, e: string) => ENTITIES[e])
    .replace(/[ \t]+/g, " ");
}

// ---------- PDF ----------

// Code -> text for one font, from its ToUnicode map. bytes: how many bytes make one code (2 for most embedded fonts).
type FontMap = { bytes: number; map: Map<number, string> };

const utf16 = (hex: string) => {
  let out = "";
  for (let i = 0; i + 4 <= hex.length; i += 4) out += String.fromCharCode(parseInt(hex.slice(i, i + 4), 16));
  return out;
};

export function parseCMap(cmap: string): FontMap {
  const map = new Map<number, string>();
  let bytes = 1;
  const space = cmap.match(/begincodespacerange\s*<([0-9a-f]+)>/i);
  if (space) bytes = Math.max(1, space[1].length / 2);
  for (const block of cmap.matchAll(/beginbfchar([^]*?)endbfchar/g)) {
    for (const [, code, dst] of block[1].matchAll(/<([0-9a-f]+)>\s*<([0-9a-f]*)>/gi)) map.set(parseInt(code, 16), utf16(dst));
  }
  for (const block of cmap.matchAll(/beginbfrange([^]*?)endbfrange/g)) {
    for (const [, lo, hi, rest] of block[1].matchAll(/<([0-9a-f]+)>\s*<([0-9a-f]+)>\s*(<[0-9a-f]*>|\[[^\]]*\])/gi)) {
      const a = parseInt(lo, 16), b = Math.min(parseInt(hi, 16), a + 0xffff);
      if (rest.startsWith("[")) {
        [...rest.matchAll(/<([0-9a-f]*)>/gi)].forEach((d, k) => { if (a + k <= b) map.set(a + k, utf16(d[1])); });
      } else {
        const base = rest.slice(1, -1);
        const head = base.slice(0, -4), last = parseInt(base.slice(-4) || "0", 16);
        for (let c = a; c <= b; c++) map.set(c, head ? utf16(head) + String.fromCharCode(last + c - a) : String.fromCharCode(last + c - a));
      }
    }
  }
  return { bytes, map };
}

const decode = (codes: number[], font: FontMap | undefined) => {
  if (!font) return String.fromCharCode(...codes);
  let out = "";
  for (let i = 0; i + font.bytes <= codes.length; i += font.bytes) {
    let code = 0;
    for (let k = 0; k < font.bytes; k++) code = code * 256 + codes[i + k];
    out += font.map.get(code) ?? "";
  }
  return out;
};

// A PDF literal string "(...)" with its escapes, as bytes.
function readLiteral(s: string, i: number): [number[], number] {
  const out: number[] = [];
  let depth = 1;
  for (i++; i < s.length && depth > 0; i++) {
    const c = s[i];
    if (c === "\\") {
      const n = s[++i];
      if (n === "n") out.push(10);
      else if (n === "r" || n === "t") out.push(32);
      else if (n !== undefined && /[0-7]/.test(n)) {
        const oct = s.slice(i, i + 3).match(/^[0-7]{1,3}/)![0];
        out.push(parseInt(oct, 8) & 255);
        i += oct.length - 1;
      } else if (n === "\r" || n === "\n") { /* a line break inside the string */ }
      else if (n !== undefined) out.push(n.charCodeAt(0) & 255);
    } else if (c === "(") { depth++; out.push(40); }
    else if (c === ")") { depth--; if (depth) out.push(41); }
    else out.push(c.charCodeAt(0) & 255);
  }
  return [out, i];
}

// The text drawn in one page stream: strings shown with Tj, TJ, ' and ", decoded with the font in use, and a new
// line wherever the text moves to a new line.
function streamText(s: string, fonts: Map<string, FontMap>): string {
  let out = "";
  let font: FontMap | undefined;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "(") {
      const [codes, next] = readLiteral(s, i);
      out += decode(codes, font);
      i = next - 1;
    } else if (c === "<" && s[i + 1] !== "<") {
      const close = s.indexOf(">", i);
      if (close < 0) break;
      const hex = s.slice(i + 1, close).replace(/[^0-9a-f]/gi, "");
      const codes: number[] = [];
      for (let k = 0; k < hex.length; k += 2) codes.push(parseInt(hex.slice(k, k + 2).padEnd(2, "0"), 16));
      out += decode(codes, font);
      i = close;
    } else if (c === "<") {
      i++; // a dictionary, skipped
    } else if (c === "/") {
      const m = s.slice(i, i + 80).match(/^\/([^\s/<>\[\]()]+)\s+[-\d.]+\s+Tf/);
      if (m) { font = fonts.get(m[1]); i += m[0].length - 1; }
    } else if (c === "T" && (s[i + 1] === "d" || s[i + 1] === "D" || s[i + 1] === "*")) out += "\n";
    else if (c === "E" && s[i + 1] === "T") out += "\n";
    else if (c === "%") { while (i < s.length && s[i] !== "\n") i++; }
  }
  return out;
}

export function pdfText(bytes: Uint8Array): string {
  const raw = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString("latin1");
  // Every object, by number, and the bytes of its stream.
  const objects = new Map<number, string>();
  for (const m of raw.matchAll(/(\d+)\s+0\s+obj\b/g)) {
    const stop = raw.indexOf("endobj", m.index);
    if (stop > 0 && !objects.has(Number(m[1]))) objects.set(Number(m[1]), raw.slice(m.index + m[0].length, stop));
  }
  let unpacked = 0;
  const streamOf = (obj: string): string | null => {
    const m = obj.match(/^([^]*?)stream\r?\n/);
    if (!m || unpacked > MAX_OUT) return null;
    const dict = m[1];
    const body = Buffer.from(obj.slice(m[0].length, obj.lastIndexOf("endstream")), "latin1");
    if (/\/FlateDecode/.test(dict)) {
      try { const out = inflateSync(body, { maxOutputLength: MAX_OUT }); unpacked += out.length; return out.toString("latin1"); } catch { return null; }
    }
    return /\/Filter/.test(dict) ? null : body.toString("latin1");
  };
  // Fonts by the names pages use for them (/F1), with their ToUnicode maps.
  const fonts = new Map<string, FontMap>();
  const fontObj = (n: number): FontMap | undefined => {
    const ref = objects.get(n)?.match(/\/ToUnicode\s+(\d+)\s+0\s+R/);
    const cmap = ref ? streamOf(objects.get(Number(ref[1])) ?? "") : null;
    return cmap ? parseCMap(cmap) : undefined;
  };
  const addFonts = (dict: string) => {
    for (const [, name, n] of dict.matchAll(/\/([^\s/<>\[\]()]+)\s+(\d+)\s+0\s+R/g)) {
      if (!fonts.has(name)) { const f = fontObj(Number(n)); if (f) fonts.set(name, f); }
    }
  };
  for (const m of raw.matchAll(/\/Font\s*(<<([^>]*)>>|(\d+)\s+0\s+R)/g)) addFonts(m[2] ?? objects.get(Number(m[3])) ?? "");

  let out = "";
  for (const obj of objects.values()) {
    if (out.length > MAX_OUT) break;
    const dict = obj.match(/^([^]*?)stream\r?\n/)?.[1];
    // Images, fonts and other binary streams aren't text.
    if (dict === undefined || /\/Subtype\s*\/(Image|Type1C|CIDFontType0C|OpenType|Form)|\/Length1|\/Type\s*\/(XObject|XRef|ObjStm|EmbeddedFile|CMap)/.test(dict)) continue;
    const text = streamOf(obj);
    if (text && /\bBT\b/.test(text)) out += streamText(text, fonts) + "\n";
  }
  // Keep lines that read like words; glyph numbers with no map come out as control characters.
  return out.split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter((l) => /[a-z]{3}/i.test(l) && !/[\u0000-\u0008\u000e-\u001f]/.test(l)).join("\n");
}

export function resumeText(bytes: Uint8Array, type: string): string {
  try {
    if (type === "application/pdf") return pdfText(bytes);
    return docxText(bytes);
  } catch {
    return "";
  }
}

// ---------- Job areas ----------

// Short lines in a résumé are mostly headings and job titles, so each one is read like a job title. An area counts
// when it comes up at least twice and makes up at least a third of what was found; at most two areas. With no
// readable text, the file name decides.
export function guessResumeAreas(text: string, fileName = ""): string[] {
  const tally = new Map<string, number>();
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length >= 4 && l.length <= 80 && l.split(/\s+/).length <= 8);
  for (const line of lines.slice(0, 400)) {
    const area = guessCategory(line);
    if (area !== "other") tally.set(area, (tally.get(area) ?? 0) + 1);
  }
  const total = [...tally.values()].reduce((a, b) => a + b, 0);
  const found = [...tally].filter(([, n]) => n >= 2 && n / total >= 1 / 3).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([a]) => a);
  if (found.length) return found;
  const fromName = guessCategory(fileName.replace(/\.(pdf|docx)$/i, "").replace(/[_-]+/g, " "));
  return fromName === "other" ? [] : [fromName];
}
