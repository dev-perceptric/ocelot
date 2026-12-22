"use client";

import Link from "next/link";
import { useState } from "react";
import { jobsHref, TOOL_GROUPS, TOOLS, TOPICS } from "@/lib/home/signals";
import { Logo, Name } from "./parts";

type Company = { name: string; slug: string; logo_url: string | null; jobs: number };
const KINDS = ["Tools", "Topics", "Companies"] as const;

// The big box of tools, topics and companies. Each tile opens its jobs, or the company's page.
export function Tiles({ counts, companies, companyCount }: { counts: Record<string, number>; companies: Company[]; companyCount: number }) {
  const [kind, setKind] = useState<(typeof KINDS)[number]>(Object.keys(counts).length ? "Tools" : "Companies");
  const [group, setGroup] = useState("All");
  const names = kind === "Topics" ? TOPICS : (group === "All" ? TOOLS : TOOL_GROUPS.find((g) => g.name === group)!.tools).map((t) => t.name);
  const list = names.filter((n) => counts[n]).sort((a, b) => counts[b] - counts[a]).slice(0, 24);
  const big = kind === "Tools" ? [TOOLS.length, "tools you can look up"] : kind === "Topics" ? [TOPICS.length, "topics you can look up"] : [companyCount, "companies hiring"];
  const top = kind === "Companies" ? companies[0]?.jobs ?? 1 : counts[list[0]] ?? 1;
  return (
    <div className="big1">
      <div className="btop">
        <p className="bn">{big[0].toLocaleString("en-US")}<small>{big[1]}</small></p>
        {Object.keys(counts).length ? <div className="sgm" role="group" aria-label="What to show">{KINDS.map((k) => <button key={k} type="button" aria-pressed={k === kind} onClick={() => setKind(k)}>{k}</button>)}</div> : null}
      </div>
      {kind === "Tools" ? <div className="cts" role="group" aria-label="Kinds of tools">{["All", ...TOOL_GROUPS.map((g) => g.name)].map((g) => <button key={g} type="button" aria-pressed={g === group} onClick={() => setGroup(g)}>{g}</button>)}</div> : <div className="gap" />}
      <p className="meta">{kind === "Companies" ? "Open jobs at each company today" : `Live job posts that mention each ${kind === "Tools" ? "tool" : "topic"}`}</p>
      <div className="tl">
        {kind === "Companies"
          ? companies.map((c) => <Link key={c.slug} href={`/companies/${c.slug}`} prefetch={false} className="wl"><Logo name={c.name} src={c.logo_url} /><b>{c.name}</b><span>{c.jobs.toLocaleString("en-US")}</span><i style={{ width: `${(c.jobs / top) * 100}%` }} /></Link>)
          : list.map((n) => <Link key={n} href={jobsHref(n)} prefetch={false} rel="nofollow" className={kind === "Tools" ? "wl" : ""}><b>{kind === "Tools" ? <Name>{n}</Name> : n[0].toUpperCase() + n.slice(1)}</b><span>{counts[n].toLocaleString("en-US")}</span><i style={{ width: `${(counts[n] / top) * 100}%` }} /></Link>)}
      </div>
    </div>
  );
}

const REPORTS = [
  { name: "AI at work", title: "Which AI tools are companies asking for?", line: "AI tools have moved into everyday job posts. If you sell training or AI services, these companies are already talking about it.", tools: ["Claude", "OpenAI", "Cursor", "ChatGPT", "GitHub Copilot"] },
  { name: "Sales tools", title: "Which sales tools come up most?", line: "If you're a partner of one of these tools, this shows you how many companies there are to talk to.", tools: ["Salesforce", "HubSpot", "Zendesk", "ZoomInfo", "Marketo"] },
  { name: "Data stacks", title: "Where do companies keep their data?", line: "Companies that name a data tool are often hiring people to build on it, which is a good time to offer help.", tools: ["Snowflake", "Databricks", "dbt", "BigQuery", "Redshift"] },
];

// Three small reports from the same counts.
export function Report({ counts }: { counts: Record<string, number> }) {
  const [at, setAt] = useState(0);
  const r = REPORTS[at];
  const rows = r.tools.filter((t) => counts[t]).sort((a, b) => counts[b] - counts[a]);
  return (
    <div className="bx">
      <div className="sq sm"><span>Live job posts today</span><div className="sgm" role="group" aria-label="Report">{REPORTS.map((x, i) => <button key={x.name} type="button" aria-pressed={i === at} onClick={() => setAt(i)}>{x.name}</button>)}</div></div>
      <div className="mr">
        <div>
          <h3>{r.title}</h3>
          <p className="ln2">{r.line}</p>
          <div className="m3">{rows.slice(0, 2).map((t) => <div key={t}><b>{counts[t].toLocaleString("en-US")}</b><span>jobs mention {t}</span></div>)}</div>
        </div>
        <div>
          <p className="cap">Live jobs that mention each tool</p>
          {rows.length ? rows.map((t) => <div key={t} className="hb"><span><Name>{t}</Name></span><i style={{ width: `${(counts[t] / counts[rows[0]]) * 100}%` }} /><b>{counts[t].toLocaleString("en-US")}</b></div>) : <p className="meta">The numbers are being counted. Try again in a minute.</p>}
        </div>
      </div>
    </div>
  );
}
