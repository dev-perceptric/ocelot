"use client";

import { Search } from "lucide-react";
import { useId, useState, type KeyboardEvent, type ReactNode } from "react";

export type Option = { key: string; label: string; show?: ReactNode };

// A search box that suggests names while you type. Arrow keys move through them, Enter picks, Escape closes.
export function Combo({ label, hint, button, options, typed, setTyped, onPick, onFree, note }: {
  label: string; hint: string; button: string; options: Option[]; typed: string; setTyped: (v: string) => void;
  onPick: (o: Option) => void; onFree: (typed: string) => void; note?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const list = open && options.length > 0;
  const pick = (o: Option) => { onPick(o); setOpen(false); setAt(-1); };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") { setOpen(false); setAt(-1); return; }
    if (!options.length || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
    e.preventDefault();
    setOpen(true);
    setAt((n) => (e.key === "ArrowDown" ? (n + 1) % options.length : (n <= 0 ? options.length : n) - 1));
  };
  return (
    <form role="search" className="cb" onSubmit={(e) => {
      e.preventDefault();
      const chosen = options[at] ?? options.find((o) => o.label.toLowerCase() === typed.trim().toLowerCase());
      if (chosen) pick(chosen);
      else if (typed.trim()) { onFree(typed.trim()); setOpen(false); }
    }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) { setOpen(false); setAt(-1); } }}>
      <label htmlFor={`${id}-in`} className="sr-only">{label}</label>
      <div className="cbi">
        <Search size={20} aria-hidden />
        <input id={`${id}-in`} type="text" role="combobox" aria-expanded={list} aria-controls={`${id}-list`} aria-autocomplete="list"
          aria-activedescendant={list && at >= 0 ? `${id}-${at}` : undefined} aria-describedby={note ? `${id}-note` : undefined}
          autoComplete="off" placeholder={hint} maxLength={80} value={typed} onKeyDown={onKey} onFocus={() => setOpen(true)}
          onChange={(e) => { setTyped(e.target.value); setOpen(true); setAt(-1); }} />
        <button type="submit" className="b p">{button}</button>
      </div>
      <ul id={`${id}-list`} role="listbox" aria-label={label} hidden={!list}>
        {options.map((o, i) => (
          <li key={o.key} id={`${id}-${i}`} role="option" aria-selected={i === at} onPointerDown={(e) => e.preventDefault()} onClick={() => pick(o)}>{o.show ?? o.label}</li>
        ))}
      </ul>
      {note ? <p id={`${id}-note`} className="cbn" role="status">{note}</p> : null}
    </form>
  );
}
