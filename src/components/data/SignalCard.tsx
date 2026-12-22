import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/home/parts";
import type { Example } from "@/lib/home/data";
import type { SignalPage } from "@/lib/signalPages";
import { SignalIcon } from "./SignalIcon";

// One signal with a real company that shows it now. The example is left out when the database can't give one.
export function SignalCard({ s, example }: { s: SignalPage; example?: Example }) {
  return (
    <Link href={`/signals/${s.slug}`} className="sc3 sgc" prefetch={false}>
      <h3><span className="ib"><SignalIcon slug={s.slug} /></span>{s.name}</h3>
      <p>{s.line}</p>
      <span className="exm">
        {example ? <span className="exr"><Logo name={example.company} src={example.logo} /><span><b>{example.company}</b> {example.note}{example.note === "is hiring" && example.job ? `: ${example.job.title}` : ""}</span></span> : null}
        <span className="exn"><ArrowRight size={16} aria-hidden />{s.means}</span>
      </span>
    </Link>
  );
}
