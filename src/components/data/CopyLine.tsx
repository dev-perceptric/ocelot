"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";

// Copies the example first line. If the browser won't allow it, the button says so and the text is there to select.
export function CopyLine({ text }: { text: string }) {
  const [state, setState] = useState<"ready" | "done" | "failed">("ready");
  useEffect(() => {
    if (state === "ready") return;
    const t = setTimeout(() => setState("ready"), 2600);
    return () => clearTimeout(t);
  }, [state]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setState("done"); } catch { setState("failed"); }
  };
  return (
    <button type="button" className="b k" onClick={copy}>
      {state === "done" ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />}
      <span aria-live="polite">{state === "done" ? "Copied" : state === "failed" ? "Couldn't copy, please select it" : "Copy this line"}</span>
    </button>
  );
}
