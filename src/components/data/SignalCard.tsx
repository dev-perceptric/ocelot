import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Logo, Marked, Photo } from "@/components/home/parts";
import { toolLogo } from "@/lib/home/signals";
import type { Example } from "@/lib/home/data";
import type { SignalPage } from "@/lib/signalPages";
import { SignalIcon } from "./SignalIcon";

// One signal with a real company that shows it now. Each group has its own picture: two logos joined by a line for tools,
// a photo for hiring, and the company's own words for plans. Without an example the card still reads well.
export function SignalCard({ s, example: e, look = s.group }: { s: SignalPage; example?: Example; look?: SignalPage["group"] }) {
  const file = e?.tool ? toolLogo(e.tool) : null;
  const said = e ? <><b>{e.company}</b> {e.note}{e.note === "is hiring" && e.job ? `: ${e.job.title}` : ""}</> : null;
  return (
    <Link href={`/signals/${s.slug}`} className={`sc3 sgc ${look === "hiring" ? "wh" : ""}`} prefetch={false}>
      {look === "hiring" ? <Photo name={s.photo} alt="" /> : (
        <span className={`vz ${look === "plans" ? "say" : "two"}`}>
          {look === "tools" && e ? <>
            <span className="lnk" aria-hidden><Logo name={e.company} src={e.logo} /><i />{/* eslint-disable-next-line @next/next/no-img-element */}
              <span className="lg">{file ? <img src={`/tools/${file}`} alt="" loading="lazy" /> : null}</span></span>
            <span className="cpt">{said}</span>
          </> : null}
          {look === "plans" && e ? <>
            <span className="who"><Logo name={e.company} src={e.logo} /><b>{e.company}</b></span>
            {e.quote ? <span className="qt"><Marked quote={e.quote} /></span> : <span className="qt">{said}</span>}
          </> : null}
        </span>
      )}
      <h3><span className="ib"><SignalIcon slug={s.slug} /></span>{s.name}</h3>
      <p>{s.line}</p>
      {look === "hiring" && e ? <span className="exr"><Logo name={e.company} src={e.logo} /><span>{said}</span></span> : null}
      <span className="sgf">{e?.count ?? (s.panel ? "Look up a company" : "See who matches")}<ArrowRight size={17} aria-hidden /></span>
    </Link>
  );
}
