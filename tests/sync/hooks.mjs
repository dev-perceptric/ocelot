// Lets plain Node load the app's server files: "@/x" is src/x, and "server-only" is empty outside Next.js.
import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const SRC = fileURLToPath(new URL("../../src/", import.meta.url));
const file = (p) => [p, `${p}.ts`, `${p}/index.ts`].find((f) => /\.\w+$/.test(f) && existsSync(f));

registerHooks({
  resolve(spec, ctx, next) {
    if (spec === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
    if (spec === "next/headers") return { url: "data:text/javascript,export const cookies = () => {}", shortCircuit: true };
    if (spec.startsWith("@/")) return { url: pathToFileURL(file(SRC + spec.slice(2))).href, shortCircuit: true };
    if (/^\.\.?\//.test(spec) && ctx.parentURL?.startsWith("file:") && !ctx.parentURL.includes("node_modules")) {
      const f = file(fileURLToPath(new URL(spec, ctx.parentURL)));
      if (f) return { url: pathToFileURL(f).href, shortCircuit: true };
    }
    return next(spec, ctx);
  },
});
