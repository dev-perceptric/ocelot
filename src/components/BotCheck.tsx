"use client";

import { createContext, startTransition, useCallback, useContext, useEffect, useRef, useState, type FormEvent } from "react";
import { readForm } from "@/components/forms";

// The bot check on the login pages: Cloudflare Turnstile. Most people never see it; now and then it asks for a click.
// The sign-in server is what enforces it (deploy/bot-check.sh), so a bot that skips our forms is stopped too.
// With no site key the check is off, and forms send as they always did.

type Turnstile = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string | undefined;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global { interface Window { turnstile?: Turnstile } }

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
// How long a form waits for an answer. Without one it's sent anyway, and the server says what to do.
const PATIENCE = 15_000;

let loading: Promise<Turnstile | null> | null = null;
function load() {
  loading ??= new Promise<Turnstile | null>((resolve) => {
    if (window.turnstile) return resolve(window.turnstile);
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => resolve(window.turnstile ?? null);
    // Blocked, or offline. Forgotten, so the next page tries again.
    script.onerror = () => { loading = null; script.remove(); resolve(null); };
    document.head.append(script);
  });
  return loading;
}

const Check = createContext<() => Promise<string>>(async () => "");

export function BotCheck({ siteKey, children }: { siteKey: string; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | undefined>(undefined);
  const answer = useRef("");
  const waiting = useRef<((token: string) => void) | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const failed = useRef(false);
  const [asking, setAsking] = useState(false);

  const settle = useCallback((token: string) => {
    clearTimeout(timer.current);
    const resolve = waiting.current;
    waiting.current = null;
    if (!resolve) { answer.current = token; return; }
    // Each answer works once, so it's used up here and the next one is asked for.
    answer.current = "";
    resolve(token);
    if (widget.current) window.turnstile?.reset(widget.current);
  }, []);

  useEffect(() => {
    if (!siteKey) return;
    let gone = false;
    load().then((turnstile) => {
      if (gone) return;
      if (!turnstile || !box.current) { failed.current = true; settle(""); return; }
      widget.current = turnstile.render(box.current, {
        sitekey: siteKey,
        appearance: "interaction-only",
        size: "flexible",
        theme: "light",
        "response-field": false,
        callback: (token: string) => { failed.current = false; setAsking(false); settle(token); },
        "expired-callback": () => { answer.current = ""; },
        "error-callback": () => { failed.current = true; settle(""); return true; },
        // Someone reading the question shouldn't be hurried.
        "before-interactive-callback": () => { clearTimeout(timer.current); setAsking(true); },
        "after-interactive-callback": () => setAsking(false),
      });
    });
    return () => {
      gone = true;
      clearTimeout(timer.current);
      if (widget.current) window.turnstile?.remove(widget.current);
      widget.current = undefined;
    };
  }, [siteKey, settle]);

  const token = useCallback(() => new Promise<string>((resolve) => {
    if (!siteKey) return resolve("");
    waiting.current = resolve;
    if (answer.current) return settle(answer.current);
    if (failed.current) {
      // Turnstile tries again by itself, so the next press waits for it. If it never loaded, only a reload helps.
      failed.current = !widget.current;
      return settle("");
    }
    timer.current = setTimeout(() => settle(""), PATIENCE);
  }), [siteKey, settle]);

  return (
    <Check.Provider value={token}>
      {children}
      {siteKey ? (
        <div className={asking ? "mt-6" : undefined}>
          {asking ? <p className="mb-2 text-meta" role="status">One quick check that you&apos;re a person:</p> : null}
          <div ref={box} />
        </div>
      ) : null}
    </Check.Provider>
  );
}

// Like keepValues in forms.ts, with the check's answer added. `checking` is true while the form waits for it.
export function useChecked(dispatch: (data: FormData) => void) {
  const token = useContext(Check);
  const [checking, setChecking] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (checking) return;
    const data = readForm(e);
    setChecking(true);
    data.set("captcha", await token());
    setChecking(false);
    startTransition(() => dispatch(data));
  };
  return [submit, checking] as const;
}
