"use client";

import { Check, Copy } from "lucide-react";
import { useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { toast } from "@/components/Toast";

// Code to copy. With more than one language there's a tab for each, and the one a person picks is used in every box on
// every page of the docs, now and on their next visit.
const KEY = "ocelot-docs-language";
const listeners = new Set<() => void>();
let picked: string | null = null;
const read = () => {
  if (picked === null) try { picked = localStorage.getItem(KEY) ?? ""; } catch { picked = ""; }
  return picked;
};
const pick = (lang: string) => {
  picked = lang;
  try { localStorage.setItem(KEY, lang); } catch { /* It still works for this visit. */ }
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

// Comments are lighter than the code. A mark counts only with a space on both sides, so an address stays whole.
const COMMENT: Record<string, RegExp> = { js: /(?:^|\s)\/\/ .*$/, python: /(?:^|\s)# .*$/ };
function Lines({ lang, code }: { lang: string; code: string }) {
  const re = COMMENT[lang];
  if (!re) return code;
  return code.split("\n").map((line, i) => {
    const at = re.exec(line)?.index ?? line.length;
    return <span key={i}>{i ? "\n" : ""}{line.slice(0, at)}{at < line.length ? <span className="text-muted">{line.slice(at)}</span> : null}</span>;
  });
}

export type CodeTab = { lang: string; label: string; code: string };
export function CodeBox({ tabs, name }: { tabs: readonly CodeTab[]; name?: string }) {
  const saved = useSyncExternalStore(subscribe, read, () => "");
  const [copied, setCopied] = useState(false);
  const id = useId(), list = useRef<HTMLDivElement>(null);
  const many = tabs.length > 1, on = Math.max(0, many ? tabs.findIndex((t) => t.lang === saved) : 0), tab = tabs[on];
  const copy = async () => {
    try { await navigator.clipboard.writeText(tab.code); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { toast("Your browser didn't allow copying. Select the text to copy it."); }
  };
  const keys = (e: KeyboardEvent) => {
    const to = e.key === "ArrowRight" ? (on + 1) % tabs.length : e.key === "ArrowLeft" ? (on + tabs.length - 1) % tabs.length : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    pick(tabs[to].lang);
    list.current?.querySelectorAll<HTMLButtonElement>("[role=tab]")[to]?.focus();
  };
  return (
    <div className="mt-4 overflow-hidden border border-border bg-surface rounded-[var(--radius-card)]">
      <div className="flex min-h-11 items-stretch justify-between gap-2 border-b border-border bg-soft pr-1">
        {many ? (
          <div ref={list} role="tablist" aria-label={name ?? "Language"} onKeyDown={keys} className="flex overflow-x-auto">
            {tabs.map((t, i) => (
              <button key={t.lang} type="button" role="tab" id={`${id}-${t.lang}`} aria-selected={i === on} aria-controls={`${id}-code`} tabIndex={i === on ? 0 : -1} onClick={() => pick(t.lang)}
                className={`-mb-px min-h-11 whitespace-nowrap border-b-2 px-3 text-meta font-bold -outline-offset-2 sm:px-4 ${i === on ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"}`}>{t.label}</button>
            ))}
          </div>
        ) : <p className="flex items-center pl-4 text-meta font-bold text-muted">{tab.label}</p>}
        <button type="button" onClick={copy} aria-label={copied ? "Copied" : `Copy: ${name ?? tab.label}`} className="flex min-h-11 shrink-0 items-center gap-2 px-3 text-meta font-bold -outline-offset-2">
          {copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}<span className="max-sm:sr-only">{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre id={`${id}-code`} role={many ? "tabpanel" : undefined} aria-labelledby={many ? `${id}-${tab.lang}` : undefined} aria-label={many ? undefined : tab.label} tabIndex={0}
        className="max-h-[560px] overflow-auto p-4 text-[13px] leading-5 -outline-offset-2"><code><Lines lang={tab.lang} code={tab.code} /></code></pre>
    </div>
  );
}
