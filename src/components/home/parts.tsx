import type { ReactNode } from "react";
import { BOARDS, toolLogo, type Quote } from "@/lib/home/signals";

// Small shared pieces of the home page. Its look lives in home.css; everything sits inside an element with class "hm".

// A tool's or job board's name with its logo.
export function Name({ children }: { children: string }) {
  const file = toolLogo(children) ?? BOARDS.find((b) => b.name === children)?.logo;
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {file ? <img src={`/tools/${file}`} alt="" width={18} height={18} loading="lazy" className="tlg size-[18px] shrink-0 object-contain" /> : null}
      {children}
    </>
  );
}

// A company's logo in a small frame, or its initials.
export function Logo({ name, src }: { name: string; src: string | null | undefined }) {
  return (
    <span className="lg" aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" loading="lazy" /> : name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("")}
    </span>
  );
}

export function Marked({ quote }: { quote: Quote }) {
  return <>{quote.before}<mark>{quote.match}</mark>{quote.after}</>;
}

// Stock photos (credited in the footer). Plain images: the files are already sized and compressed.
export function Photo({ name, alt, className = "", first = false }: { name: string; alt: string; className?: string; first?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/home/${name}.webp`} alt={alt} loading={first ? "eager" : "lazy"} fetchPriority={first ? "high" : undefined} className={`ph ${className}`} />;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
export function Head({ title, children }: { title: string; children: ReactNode }) {
  return <div className="hd2"><h2>{title}</h2><p>{children}</p></div>;
}
