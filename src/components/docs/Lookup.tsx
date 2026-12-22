"use client";

import { useId, useState } from "react";
import { inputClass } from "@/components/ui";
import type { ItemGroup } from "@/lib/apiDocs/content";

// A list of names and their ids, with a box to narrow it when it's long.
export function Lookup({ groups, what }: { groups: ItemGroup[]; what: string }) {
  const [q, setQ] = useState("");
  const id = useId(), asked = q.trim().toLowerCase().replaceAll("_", " ");
  const size = groups.reduce((n, g) => n + g.items.length, 0);
  const left = groups.map((g) => ({ ...g, items: g.items.filter((x) => `${x.name} ${x.id}`.toLowerCase().replaceAll("_", " ").includes(asked)) })).filter((g) => g.items.length);
  const found = left.reduce((n, g) => n + g.items.length, 0);
  return (
    <div className="mt-4">
      {size > 40 ? (
        <div className="mb-4 max-w-[360px]">
          <label htmlFor={id} className="mb-1 block text-meta font-bold">Find in {what}</label>
          <input id={id} type="search" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" className={inputClass} />
          <p role="status" className="mt-1 text-meta text-muted">{asked ? (found ? `${found} of ${size}` : "Nothing with that name. A shorter word may help.") : `${size} in all`}</p>
        </div>
      ) : null}
      <div className="flex flex-col gap-5">
        {left.map((g) => (
          <div key={g.name}>
            {g.name ? <h3 className="text-body font-bold">{g.name}</h3> : null}
            <ul className="mt-1 grid gap-x-6 sm:grid-cols-2">
              {g.items.map((x) => (
                <li key={x.id} className="flex min-w-0 items-baseline justify-between gap-3 border-b border-line py-1.5 text-meta">
                  <span className="min-w-0 break-words">{x.name}</span><code className="min-w-0 break-all text-right text-muted">{x.id}</code>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
