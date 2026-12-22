"use client";

import { useEffect, useRef } from "react";
import "./figure.css";
import { usePaused } from "./motion";

type Handle = { destroy: () => void };
type Fig = { name: string; range: number[]; tour: unknown; mount: (at: { stage: HTMLElement; svg: SVGElement; read: { textContent: string } }, value: number) => Handle };
type Engine = {
  inject: (root: Document) => void;
  mk: (tag: string, attrs: Record<string, string>, parent: Element) => SVGElement;
  tour: (stage: HTMLElement, stops: unknown) => { stop: () => void };
};
let styled = false;

// One of Ocelot's line drawings (figures/figures.js). It loads when it's about to be seen, plays by itself, follows the
// pointer, and rests when motion is paused. Decoration only, so screen readers skip it.
export function Figure({ name, className = "" }: { name: string; className?: string }) {
  const stage = useRef<HTMLDivElement>(null);
  const handle = useRef<{ fig: Fig; hl: Engine; drawn: Handle; tour: { stop: () => void } | null } | null>(null);
  const paused = usePaused();
  const still = useRef(paused);

  useEffect(() => {
    still.current = paused;
    const h = handle.current, el = stage.current;
    if (!h || !el) return;
    if (paused) { h.tour?.stop(); h.tour = null; }
    else h.tour ??= h.hl.tour(el, h.fig.tour);
  }, [paused]);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    let gone = false;
    const seen = new IntersectionObserver(async (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      seen.disconnect();
      const [{ default: FIGS }, { default: engine }] = await Promise.all([import("./figures/figures.js"), import("./figures/hairline.js")]);
      if (gone) return;
      const hl = engine as unknown as Engine, fig = (FIGS as Record<string, Fig>)[name];
      if (!styled) { hl.inject(document); styled = true; }
      const svg = hl.mk("svg", { viewBox: "0 0 400 320", focusable: "false" }, el);
      const drawn = fig.mount({ stage: el, svg, read: { textContent: "" } }, fig.range[1]);
      handle.current = { fig, hl, drawn, tour: still.current ? null : hl.tour(el, fig.tour) };
    }, { rootMargin: "300px 0px" });
    seen.observe(el);
    return () => {
      gone = true;
      seen.disconnect();
      handle.current?.tour?.stop();
      handle.current?.drawn.destroy();
      handle.current = null;
      el.replaceChildren();
    };
  }, [name]);

  return <div ref={stage} data-hairline={name} aria-hidden className={`fg ${className}`} />;
}
