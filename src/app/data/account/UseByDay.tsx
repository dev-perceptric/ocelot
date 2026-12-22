"use client";

import { useState } from "react";
import { Table, Td, Th } from "@/components/ui";
import { topOf, type Day } from "@/lib/dataApi/usage";

const n = (x: number) => x.toLocaleString("en-US");
const short = (x: number) => (x >= 1000 ? `${x / 1000}K` : n(x));
const name = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "short" });

// Credits used on each of the last 30 days. Point at a day, tap it or move with the arrow keys to see its numbers;
// the table underneath has the same ones.
export function UseByDay({ days }: { days: Day[] }) {
  const [at, setAt] = useState<number | null>(null);
  const used = days.reduce((sum, d) => sum + d.credits, 0);
  const top = topOf(Math.max(...days.map((d) => d.credits)));
  const busy = days.filter((d) => d.calls);
  const last = days.length - 1;
  const move = (e: React.KeyboardEvent) => {
    const to = { ArrowLeft: (at ?? last + 1) - 1, ArrowRight: (at ?? -1) + 1, Home: 0, End: last }[e.key];
    if (e.key === "Escape") setAt(null);
    if (to === undefined) return;
    e.preventDefault();
    setAt(Math.min(last, Math.max(0, to)));
  };
  const day = at === null ? null : days[at];

  return (
    <section aria-labelledby="use">
      <h2 id="use" className="text-card font-bold">Your use by day</h2>
      <p className="mt-2 max-w-[640px] text-body text-muted">
        {busy.length ? <>You used <b className="text-ink">{n(used)} {used === 1 ? "credit" : "credits"}</b> in the last {days.length} days.</>
          : "Nothing in the last 30 days. Once you make a call, you can follow your credits here."}
      </p>
      {busy.length ? (
        <div className="mt-4 max-w-[760px] border border-border bg-surface p-5 rounded-[var(--radius-card)]">
          <div className="grid grid-cols-[auto_1fr] gap-x-3">
            <div className="relative h-[180px] w-9 text-right text-label text-muted" aria-hidden>
              {[top, top / 2, 0].map((v) => <span key={v} className="absolute right-0 -translate-y-1/2" style={{ top: `${(1 - v / top) * 100}%` }}>{short(v)}</span>)}
            </div>
            <div className="relative h-[180px]" onMouseLeave={() => setAt(null)}>
              {[0, 50, 100].map((y) => <span key={y} aria-hidden className={`absolute inset-x-0 border-t ${y === 100 ? "border-input-border" : "border-line"}`} style={{ top: `${y}%` }} />)}
              <div className="absolute inset-0 flex" role="slider" tabIndex={0} aria-label="Day" aria-valuemin={1} aria-valuemax={days.length} aria-valuenow={(at ?? last) + 1}
                aria-valuetext={`${name(days[at ?? last].day)}: ${n(days[at ?? last].credits)} credits used, ${n(days[at ?? last].jobs)} jobs sent, ${n(days[at ?? last].companies)} companies sent, ${n(days[at ?? last].calls)} calls`}
                onKeyDown={move} onFocus={() => setAt((x) => x ?? last)} onBlur={() => setAt(null)}>
                {days.map((d, i) => (
                  <div key={d.day} className={`flex h-full flex-1 items-end justify-center px-px ${i === at ? "bg-canvas" : ""}`} onMouseEnter={() => setAt(i)} onClick={() => setAt(i)}>
                    {d.credits ? <span className="w-full max-w-6 rounded-t-[4px] bg-ink" style={{ height: `max(2px, ${(d.credits / top) * 100}%)` }} /> : null}
                  </div>
                ))}
              </div>
              {day && at !== null ? (
                <div className="pointer-events-none absolute bottom-full z-10 mb-1 w-max -translate-x-1/2 border border-border bg-surface px-3 py-2 text-meta shadow-md rounded-[var(--radius-control)]"
                  style={{ left: `clamp(70px, ${((at + 0.5) / days.length) * 100}%, calc(100% - 70px))` }}>
                  <p className="text-muted">{name(day.day)}</p>
                  <p><b>{n(day.credits)}</b> {day.credits === 1 ? "credit" : "credits"} used</p>
                  <p><b>{n(day.jobs)}</b> {day.jobs === 1 ? "job" : "jobs"} sent</p>
                  <p><b>{n(day.companies)}</b> {day.companies === 1 ? "company" : "companies"} sent</p>
                  <p><b>{n(day.calls)}</b> {day.calls === 1 ? "call" : "calls"}</p>
                </div>
              ) : null}
            </div>
            <span />
            <div className="mt-2 flex justify-between text-label text-muted" aria-hidden>
              <span>{name(days[0].day)}</span><span>{name(days[Math.floor(days.length / 2)].day)}</span><span>{name(days[last].day)}</span>
            </div>
          </div>
          <details className="mt-4">
            <summary className="cursor-pointer text-body underline">See the numbers</summary>
            <p className="my-3 text-meta text-muted">A job uses 1 credit and a company uses 3. The ones you already had are sent again for free, so the numbers may not add up to your credits. Days are counted in UTC.</p>
            <Table label="Your use by day">
              <thead><tr><Th>Day</Th><Th>Credits used</Th><Th>Jobs sent</Th><Th>Companies sent</Th><Th>Calls</Th></tr></thead>
              <tbody>{[...busy].reverse().map((d) => <tr key={d.day}><Td className="whitespace-nowrap">{name(d.day)}</Td><Td>{n(d.credits)}</Td><Td>{n(d.jobs)}</Td><Td>{n(d.companies)}</Td><Td>{n(d.calls)}</Td></tr>)}</tbody>
            </Table>
          </details>
        </div>
      ) : null}
    </section>
  );
}
