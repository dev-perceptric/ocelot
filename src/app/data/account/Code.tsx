"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "@/components/Toast";

// Something to copy into a terminal, word for word.
export function Code({ label, children }: { label: string; children: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(children); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { toast("Your browser didn't allow copying. Select the text to copy it."); }
  };
  return (
    <div className="mt-3 overflow-hidden border border-border bg-surface rounded-[var(--radius-card)]">
      <div className="flex items-center justify-between gap-4 border-b border-border pl-4 pr-2">
        <p className="text-meta text-muted">{label}</p>
        <button type="button" onClick={copy} aria-label={`Copy: ${label}`} className="flex min-h-11 items-center gap-2 px-2 text-meta font-bold">
          {copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}{copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre tabIndex={0} aria-label={label} className="overflow-x-auto p-4 text-meta"><code>{children}</code></pre>
    </div>
  );
}
