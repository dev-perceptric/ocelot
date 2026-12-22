import { Zap } from "lucide-react";
import Link from "next/link";
import { Logo, Marked } from "@/components/home/parts";
import type { Example } from "@/lib/home/data";
import type { SignalPage } from "@/lib/signalPages";

// A live job post on the left, the signal it holds in the middle, what it may mean and a first line on the right. The
// dots on the lines stop with the pause button (UseTabs sets "paused").
export function SignalFlow({ s, example: e }: { s: SignalPage; example?: Example }) {
  return (
    <div className="sfl">
      <div className="pst">
        {e ? <>
          <p className="who"><Logo name={e.company} src={e.logo} /><span><b>{e.company}</b><small>From a live job post</small></span></p>
          <p className="ttl">{e.job ? <Link href={`/jobs/${e.job.slug}`} prefetch={false}>{e.job.title}</Link> : e.company}</p>
          {e.quote ? <p className="qt"><Marked quote={e.quote} /></p> : null}
          {e.count ? <p className="num">{e.count}</p> : null}
        </> : <p className="none">This example didn&apos;t load. You can still <Link href={`/signals/${s.slug}`}>see who matches</Link>.</p>}
      </div>
      <span className="con" aria-hidden />
      <p className="pil"><Zap size={16} aria-hidden />{s.name}</p>
      <span className="con" aria-hidden />
      <div className="out">
        <p className="mea"><small>What it may mean</small>{s.means}</p>
        <p className="fst"><small>A first line you could try</small>&ldquo;{s.opener}&rdquo;</p>
      </div>
    </div>
  );
}
