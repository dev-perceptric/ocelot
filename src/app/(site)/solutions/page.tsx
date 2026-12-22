import type { Metadata } from "next";
import Link from "next/link";
import { SolutionIcon } from "@/components/data/SolutionIcon";
import { Figure } from "@/components/home/Figure";
import { PauseButton } from "@/components/home/Hero";
import { Photo } from "@/components/home/parts";
import { Closing } from "@/components/home/sections";
import "@/components/home/home.css";
import "@/components/home/pages.css";
import { GROUPS, SOLUTIONS } from "@/lib/solutions";

export const metadata: Metadata = {
  title: "Ways to use hiring data",
  description: "See how sales teams, agencies, recruiters, investors and software companies can use live job posts to find and understand companies.",
  alternates: { canonical: "/solutions" },
};

export default function Solutions() {
  return (
    <div className="hm">
      <section className="so"><div className="w">
        <div>
          <p className="eb">Solutions</p>
          <h1>Ways to use <mark>hiring data</mark></h1>
          <p className="lede">Whether you sell, recruit or invest, there&apos;s a page here with steps you can follow and live examples to look at. Choose the one that sounds most like you.</p>
        </div>
        <div className="sof"><Figure name="chairs" /><PauseButton /></div>
      </div></section>
      {GROUPS.map((g) => (
        <section key={g.key} className="sx s2" id={g.key}><div className="w">
          <div className="hl"><h2>{g.name}</h2><p>{g.line}</p></div>
          <div className={`c3 n${SOLUTIONS.filter((s) => s.group === g.key).length}`}>
            {SOLUTIONS.filter((s) => s.group === g.key).map((s) => (
              <Link key={s.slug} href={`/solutions/${s.slug}`} className="wh sc3" prefetch={false}>
                <Photo name={s.photo} alt="" />
                <h3><span className="ib"><SolutionIcon slug={s.slug} /></span>{s.name}</h3><p>{s.line}</p>
              </Link>
            ))}
          </div>
        </div></section>
      ))}
      <Closing title="Have something else in mind?" text="Tell us what you're hoping to find. We read every note, and it helps us decide what to build next." />
    </div>
  );
}
