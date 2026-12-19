// Draws a builder résumé as a PDF (docs/m11-resume-builder.md). One column of real text, so applicant tracking
// systems can read it. pdf-lib runs in plain Node on our own server: no browser, no outside service.
// The font is Lato (the brand font), embedded with only the letters used, so names like "Nguyễn" come out right.

import { PDFDocument, rgb, type PDFFont, type PDFPage, type RGB } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { allText, missingLetters, resumeBlocks, wrapText, type Blocks, type Item, type ResumeData, type Template } from "./resumeBuilder.ts";

export type Fonts = { regular: Uint8Array; bold: Uint8Array };
type Size = [number, number];

// Page sizes in points (72 to the inch).
const LETTER_WIDTH = 612;
const LETTER_HEIGHT = 792;
const A4_WIDTH = 595.28;
const A4_HEIGHT = 841.89;
const LETTER: Size = [LETTER_WIDTH, LETTER_HEIGHT];
const A4: Size = [A4_WIDTH, A4_HEIGHT];
const MARGIN = 54;
const HALF = 2;

// Ink, muted text and border from docs/brand.md, as 0 to 1 color parts.
const INK_PART = 0.102;
const MUTED_PART = 0.349;
const RULE_PART = 0.83;
const INK = rgb(INK_PART, INK_PART, INK_PART);
const MUTED = rgb(MUTED_PART, MUTED_PART, MUTED_PART);
const RULE = rgb(RULE_PART, RULE_PART, RULE_PART);

const NAME_SIZE = 22;
const HEADLINE_SIZE = 11.5;
const SMALL_SIZE = 9.5;
const TITLE_SIZE = 10.5;
const BODY_SIZE = 10;
const LEADING = 1.38; // line height as a share of the text size
const AFTER_HEADER = 14;
const BEFORE_SECTION = 12;
const AFTER_TITLE = 7;
const BETWEEN_ITEMS = 8;
const BULLET_INDENT = 12;
const BULLET_X = 3;
const DATES_GAP = 12;
const RULE_DROP = 2;
const RULE_WIDTH = 0.75;
const SHORT_RULE = 28;
const SHORT_RULE_WIDTH = 2;
const KEEP_LINES = 2; // body lines kept with an entry's heading

type Style = { center: boolean; upperTitles: boolean; fullRule: boolean };
const STYLES: Record<Template, Style> = {
  classic: { center: true, upperTitles: true, fullRule: true },
  modern: { center: false, upperTitles: false, fullRule: false },
};

const lineHeight = (size: number) => size * LEADING;
const baseline = (top: number, size: number) => top - lineHeight(size) + (lineHeight(size) - size) / HALF;

type Line = { text: string; font: PDFFont; size: number; color?: RGB; x?: number; width?: number; center?: boolean };

// Moves down the page as it writes, and turns the page when the next block won't fit.
class Pen {
  page: PDFPage;
  y: number;
  private doc: PDFDocument;
  private size: Size;
  readonly regular: PDFFont;
  readonly bold: PDFFont;
  constructor(doc: PDFDocument, size: Size, regular: PDFFont, bold: PDFFont) {
    this.doc = doc;
    this.size = size;
    this.regular = regular;
    this.bold = bold;
    this.page = doc.addPage(size);
    this.y = size[1] - MARGIN;
  }
  get width() { return this.size[0] - MARGIN * HALF; }
  get right() { return this.size[0] - MARGIN; }
  room(height: number) {
    if (this.y - height >= MARGIN) return;
    this.page = this.doc.addPage(this.size);
    this.y = this.size[1] - MARGIN;
  }
  down(by: number) { this.y -= by; }
  // Writes text wrapped to a width.
  write(l: Line) {
    const x = l.x ?? MARGIN;
    const width = l.width ?? this.width;
    wrapText(l.text, width, (s) => l.font.widthOfTextAtSize(s, l.size)).forEach((text) => {
      this.room(lineHeight(l.size));
      const left = l.center ? x + (width - l.font.widthOfTextAtSize(text, l.size)) / HALF : x;
      if (text) this.page.drawText(text, { x: left, y: baseline(this.y, l.size), size: l.size, font: l.font, color: l.color ?? INK });
      this.y -= lineHeight(l.size);
    });
  }
}

function header(pen: Pen, b: Blocks, style: Style) {
  pen.write({ text: b.name, font: pen.bold, size: NAME_SIZE, center: style.center });
  if (b.headline) pen.write({ text: b.headline, font: pen.regular, size: HEADLINE_SIZE, center: style.center });
  if (b.contact.length) pen.write({ text: b.contact.join("  ·  "), font: pen.regular, size: SMALL_SIZE, color: MUTED, center: style.center });
  pen.down(AFTER_HEADER);
}

function sectionTitle(pen: Pen, title: string, style: Style) {
  pen.room(BEFORE_SECTION + lineHeight(TITLE_SIZE) + AFTER_TITLE + lineHeight(BODY_SIZE) * KEEP_LINES);
  pen.down(BEFORE_SECTION);
  pen.write({ text: style.upperTitles ? title.toUpperCase() : title, font: pen.bold, size: TITLE_SIZE });
  const y = pen.y - RULE_DROP;
  pen.page.drawLine({
    start: { x: MARGIN, y }, end: { x: style.fullRule ? pen.right : MARGIN + SHORT_RULE, y },
    thickness: style.fullRule ? RULE_WIDTH : SHORT_RULE_WIDTH, color: style.fullRule ? RULE : INK,
  });
  pen.down(AFTER_TITLE);
}

function entry(pen: Pen, it: Item) {
  pen.room(lineHeight(TITLE_SIZE) + lineHeight(BODY_SIZE) * KEEP_LINES);
  const datesWidth = it.dates ? pen.regular.widthOfTextAtSize(it.dates, SMALL_SIZE) : 0;
  if (it.heading && it.dates) {
    pen.page.drawText(it.dates, { x: pen.right - datesWidth, y: baseline(pen.y, TITLE_SIZE), size: SMALL_SIZE, font: pen.regular, color: MUTED });
  }
  if (it.heading) pen.write({ text: it.heading, font: pen.bold, size: TITLE_SIZE, width: pen.width - (datesWidth ? datesWidth + DATES_GAP : 0) });
  else if (it.dates) pen.write({ text: it.dates, font: pen.regular, size: SMALL_SIZE, color: MUTED });
  if (it.sub) pen.write({ text: it.sub, font: pen.regular, size: SMALL_SIZE, color: MUTED });
  if (it.text) pen.write({ text: it.text, font: pen.regular, size: BODY_SIZE });
  it.bullets.forEach((b) => {
    // The mark sits beside the bullet's first line, so that line is kept on this page.
    pen.room(lineHeight(BODY_SIZE));
    pen.page.drawText("•", { x: MARGIN + BULLET_X, y: baseline(pen.y, BODY_SIZE), size: BODY_SIZE, font: pen.regular, color: INK });
    pen.write({ text: b, font: pen.regular, size: BODY_SIZE, x: MARGIN + BULLET_INDENT, width: pen.width - BULLET_INDENT });
  });
  pen.down(BETWEEN_ITEMS);
}

export type MadePdf = { bytes: Uint8Array; missing: string[]; pages: number };

export async function resumePdf(data: ResumeData, template: Template, fonts: Fonts): Promise<MadePdf> {
  const b = resumeBlocks(data);
  const style = STYLES[template] ?? STYLES.classic;
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const [regular, bold] = await Promise.all([doc.embedFont(fonts.regular, { subset: true }), doc.embedFont(fonts.bold, { subset: true })]);
  const pen = new Pen(doc, data.paper === "a4" ? A4 : LETTER, regular, bold);

  header(pen, b, style);
  b.sections.forEach((s) => {
    sectionTitle(pen, s.title, style);
    s.items.forEach((it) => entry(pen, it));
  });

  doc.setTitle(b.name ? `${b.name} résumé` : "Résumé");
  if (b.name) doc.setAuthor(b.name);
  doc.setCreator("Ocelot résumé builder");
  doc.setProducer("Ocelot");

  const faces = [fontkit.create(fonts.regular as Buffer), fontkit.create(fonts.bold as Buffer)];
  const missing = missingLetters(allText(b), (cp) => faces.every((f) => f.hasGlyphForCodePoint(cp)));
  // Plain objects (no object streams): older applicant tracking systems, and Ocelot's own reader, read them best.
  return { bytes: await doc.save({ useObjectStreams: false }), missing, pages: doc.getPageCount() };
}
