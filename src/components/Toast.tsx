"use client";

import { useSyncExternalStore } from "react";

// Short confirmations ("Saved", "Invite sent"). Read out by screen readers. Errors stay next to the field instead.
// action: one button on the toast, like Undo; the toast stays a little longer so there's time to use it.
type Action = { label: string; onClick: () => void };
type Item = { id: number; text: string; action?: Action };
let items: Item[] = [];
let next = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export function toast(text: string, action?: Action) {
  const id = next++;
  items = [...items, { id, text, action }];
  emit();
  setTimeout(() => { items = items.filter((i) => i.id !== id); emit(); }, action ? 7000 : 4000);
}

const dismiss = (id: number) => { items = items.filter((i) => i.id !== id); emit(); };

const empty: Item[] = [];

export function ToastHost() {
  const list = useSyncExternalStore(subscribe, () => items, () => empty);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex flex-col items-center gap-2 px-4">
      {list.map((t) => t.action ? (
        <p key={t.id} className="pointer-events-auto flex items-center gap-4 bg-ink py-2 pl-4 pr-2 text-meta font-bold text-surface rounded-[var(--radius-control)]">
          {t.text}
          <button type="button" onClick={() => { dismiss(t.id); t.action!.onClick(); }}
            className="min-h-9 border border-surface px-3 hover:bg-surface hover:text-ink rounded-[var(--radius-control)]">{t.action.label}</button>
        </p>
      ) : (
        <p key={t.id} className="bg-ink px-4 py-3 text-meta font-bold text-surface rounded-[var(--radius-control)]">{t.text}</p>
      ))}
    </div>
  );
}
