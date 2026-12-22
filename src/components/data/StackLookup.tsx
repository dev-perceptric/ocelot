"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Logo, Marked, Name, plural } from "@/components/home/parts";
import { strength, type Stack } from "@/lib/home/signals";
import { Combo } from "./Combo";

type Company = { name: string; slug: string; logo: string | null };

// Type a company, see the tools its own job posts name. Each tool shows how many posts mention it and a sentence from one.
export function StackLookup({ first, known }: { first: Stack | null; known: Company[] }) {
  const [typed, setTyped] = useState("");
  const [options, setOptions] = useState<{ for: string; list: Company[] }>({ for: "", list: [] });
  const [stack, setStack] = useState<Stack | "loading" | "failed" | "missing" | null>(first);
  const [asked, setAsked] = useState(first?.company ?? "");
  const turn = useRef(0);
  const q = typed.trim();

  useEffect(() => {
    if (q.length < 2) return;
    const stop = new AbortController();
    const wait = setTimeout(async () => {
      try {
        const r = await fetch(`/api/home/companies?q=${encodeURIComponent(q)}`, { signal: stop.signal });
        if (r.ok) setOptions({ for: q, list: await r.json() as Company[] });
      } catch { /* The next letter asks again. */ }
    }, 180);
    return () => { clearTimeout(wait); stop.abort(); };
  }, [q]);

  const show = async (c: { name: string; slug: string }) => {
    const mine = ++turn.current;
    setAsked(c.name); setTyped(""); setStack("loading");
    try {
      const r = await fetch(`/api/home/stack?company=${c.slug}`);
      const got = r.status === 404 ? "missing" as const : r.ok ? await r.json() as Stack : "failed" as const;
      if (mine === turn.current) setStack(got);
    } catch { if (mine === turn.current) setStack("failed"); }
  };
  const list = q.length < 2 ? [] : options.list;
  const top = stack && typeof stack === "object" ? stack.tools[0]?.posts ?? 1 : 1;
  return (
    <div className="stk">
      <Combo label="Company name" hint="Type a company, like Databricks" button="Look up" typed={typed} setTyped={setTyped}
        options={list.map((c) => ({ key: c.slug, label: c.name, show: <><Logo name={c.name} src={c.logo} />{c.name}</> }))}
        onPick={(o) => show({ name: o.label, slug: o.key })} onFree={(t) => { if (list[0]) show(list[0]); else { setAsked(t); setStack("missing"); } }}
        note={q.length > 1 && options.for === q && !list.length ? "No company with that name is hiring on Ocelot right now." : undefined} />
      {known.length ? (
        <div className="sug" role="group" aria-label="Companies to try">
          {known.map((c) => <button key={c.slug} type="button" aria-pressed={asked === c.name} onClick={() => show(c)}><Logo name={c.name} src={c.logo} />{c.name}</button>)}
        </div>
      ) : null}
      <div className="bx res" aria-live="polite" aria-busy={stack === "loading"}>
        {stack === "loading" ? <div role="status" aria-label="Loading">{[0, 1, 2, 3].map((i) => <div key={i} className="ac wait"><span className="lg" /><span /></div>)}</div>
          : stack === "missing" || !stack ? <p className="none">{asked ? <>We couldn&apos;t find {asked} among the companies hiring on Ocelot. Try another name, or <Link href="/companies">see who&apos;s hiring</Link>.</> : "Type a company's name to see the tools it mentions."}</p>
          : stack === "failed" ? <p className="none">{asked} didn&apos;t load this time. Please try again in a moment.</p>
          : <>
            <div className="skh">
              <Logo name={stack.company} src={stack.logo} />
              <div><h3><Link href={`/companies/${stack.slug}`}>{stack.company}</Link></h3><p>Read from {stack.read < stack.open ? `its newest ${plural(stack.read, "job post")}` : plural(stack.read, "open job post")}</p></div>
              <b>{plural(stack.tools.length, "tool")}</b>
            </div>
            {stack.tools.length ? <ul className="skl">
              {stack.tools.slice(0, 8).map((t) => (
                <li key={t.name}>
                  <span className="n"><Name>{t.name}</Name></span>
                  <i><b style={{ width: `${Math.max(3, (t.posts / top) * 100)}%` }} /></i>
                  <span className="c">{plural(t.posts, "post")}<small>{strength(t.posts)}</small></span>
                  {t.quote ? <p className="qt"><Marked quote={t.quote} /> <Link href={`/jobs/${t.job.slug}`}>{t.job.title}</Link></p> : null}
                </li>
              ))}
              {stack.tools.length > 8 ? <li className="also"><span>Also mentioned</span>{stack.tools.slice(8).map((t) => <span key={t.name} className="g"><Name>{t.name}</Name></span>)}</li> : null}
            </ul> : <p className="none">{stack.company}&apos;s job posts don&apos;t name any of the tools we look for. You can still <Link href={`/companies/${stack.slug}`}>read its open jobs</Link>.</p>}
          </>}
      </div>
    </div>
  );
}
