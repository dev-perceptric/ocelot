import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Fonts } from "@/lib/resumePdf";

// The Lato files the résumé PDFs embed (assets/fonts, OFL licence). next.config.ts copies them into the standalone
// build for the routes that read them. Read once per server process.
let cached: Fonts | null = null;

export async function resumeFonts(): Promise<Fonts> {
  if (cached) return cached;
  const dir = path.join(process.cwd(), "assets", "fonts");
  const [regular, bold] = await Promise.all([readFile(path.join(dir, "lato-regular.woff")), readFile(path.join(dir, "lato-bold.woff"))]);
  cached = { regular, bold };
  return cached;
}
