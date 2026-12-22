import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { SignalIcon } from "@/components/data/SignalIcon";
import { signalPage } from "@/lib/signalPages";
import { Logo, Name } from "./parts";

// One real job post, from DataGrail's career page, and what can be read from it. It's kept here as an example with its
// date, so it stays true after the job closes. Colors: 1 role and company, 2 tools, 3 needs, 4 pay and dates.
const K = ({ n, children }: { n: 1 | 2 | 3 | 4; children: ReactNode }) => <span className={`k u k${n}`}>{children}</span>;
const Row = ({ n, name, children }: { n: 1 | 2 | 3 | 4; name: string; children: ReactNode }) => <div className="xr"><dt><i className={`dot k${n}`} />{name}</dt><dd>{children}</dd></div>;

function Post() {
  return (
      <div className="bx doc">
        <p className="bar1">Job post on <Name>Greenhouse</Name></p>
        <div className="bd">
          <h3><K n={1}>Senior Demand Generation Manager</K></h3>
          <p><K n={1}>DataGrail</K> · <K n={1}>Remote, United States</K></p>
          <p><K n={3}>Own paid media</K> end to end, building, launching, and optimizing campaigns across <K n={2}><Name>Google Ads</Name></K>, LinkedIn Campaign Manager, and YouTube while partnering with <K n={1}>our agency</K> on execution.</p>
          <p>Architect <K n={2}><Name>HubSpot</Name></K> as an owner, managing workflows, lifecycle stages, lead scoring, campaign objects, and the <K n={2}><Name>Salesforce</Name></K> sync.</p>
          <p>B2B SaaS <K n={3}>demand generation</K> experience, ideally within a considered, multi-stakeholder sales cycle.</p>
          <p>Compensation Range <K n={4}>$140,000 to $165,000 USD</K></p>
          <p>Posted <K n={4}>August 29, 2026</K></p>
        </div>
      </div>
  );
}

export function ReadPost({ logo }: { logo: string | null }) {
  return (
    <div className="xt">
      <Post />
      <span className="go" aria-hidden><ArrowRight size={20} /></span>
      <div className="bx facts">
        <h3>What you can learn from it</h3>
        <p className="lgd"><span><i className="dot k1" />Role and company</span><span><i className="dot k2" />Tools</span><span><i className="dot k3" />Needs</span><span><i className="dot k4" />Pay and dates</span></p>
        <dl>
          <Row n={1} name="Job title"><b>Senior Demand Generation Manager</b></Row>
          <Row n={1} name="Company"><b className="co"><Logo name="DataGrail" src={logo} />DataGrail</b></Row>
          <Row n={1} name="Location"><b>United States</b><small>Remote</small></Row>
          <Row n={1} name="Clue"><b>Already works with an agency</b></Row>
          <Row n={4} name="Salary"><b>$140,000 to $165,000</b><small>per year</small></Row>
          <Row n={2} name="Tools">{["HubSpot", "Salesforce", "Google Ads"].map((t) => <span key={t} className="k k2"><Name>{t}</Name></span>)}</Row>
          <Row n={3} name="Needs"><span className="k k3">Demand generation</span><span className="k k3">Paid media</span></Row>
          <Row n={4} name="Posted"><b>August 29, 2026</b></Row>
        </dl>
      </div>
    </div>
  );
}

// The same post again, with the signals someone could take from it.
const HELD: { slug: string; n: 1 | 2 | 3; words: string; why: string }[] = [
  { slug: "hires-your-buyer", n: 1, words: "Senior Demand Generation Manager", why: "If you sell to marketing teams, this may be your next contact." },
  { slug: "works-with-your-product", n: 2, words: "HubSpot and Salesforce", why: "A product that connects to either one has an easy way in." },
  { slug: "problem-you-solve", n: 3, words: "Own paid media end to end", why: "They may want help with their ads while they look for someone." },
  { slug: "works-in-your-field", n: 3, words: "B2B SaaS", why: "The company says which market it's in, so you can mention a similar customer." },
];
export function PostSignals() {
  return (
    <div className="xt">
      <Post />
      <span className="go" aria-hidden><ArrowRight size={20} /></span>
      <ul className="bx hld">
        {HELD.map((h) => (
          <li key={h.slug}><Link href={`/signals/${h.slug}`} prefetch={false}>
            <span className="ib"><SignalIcon slug={h.slug} /></span>
            <span><b>{signalPage(h.slug)!.name}</b><span className={`k k${h.n}`}>{h.words}</span><small>{h.why}</small></span>
          </Link></li>
        ))}
      </ul>
    </div>
  );
}

// How the same post could show up inside someone else's product. The call and the field names are the API's own (tests/pricing.test.ts).
export function InYourProduct({ logo }: { logo: string | null }) {
  return (
    <div className="bx em">
      <div className="l">
        <div className="hd"><code>POST /v1/jobs/search</code><span className="g">Ocelot API</span></div>
        <div className="rw k1"><code><span className="k">&quot;title&quot;</span>: &quot;Senior Demand Gen…&quot;</code></div>
        <div className="rw k2"><code><span className="k">&quot;workplace&quot;</span>: &quot;remote&quot;</code></div>
        <div className="rw k4"><code><span className="k">&quot;pay&quot;</span>: {"{"} &quot;min&quot;: 140000, … {"}"}</code></div>
        <div className="rw k3"><code><span className="k">&quot;posted_at&quot;</span>: &quot;2026-08-29&quot;</code></div>
      </div>
      <div className="ln" aria-hidden><i className="k1" /><i className="k2" /><i className="k4" /><i className="k3" /></div>
      <div className="r">
        <div className="hd"><b><Logo name="DataGrail" src={logo} />DataGrail</b><span className="g">Your product</span></div>
        <div className="rw k1"><span>Hiring</span><b className="k">Senior Demand Gen Manager</b></div>
        <div className="rw k2"><span>Where</span><b className="k">Remote</b></div>
        <div className="rw k4"><span>Salary</span><b className="k">$140k to $165k</b></div>
        <div className="rw k3"><span>Posted</span><b className="k">August 29, 2026</b></div>
      </div>
    </div>
  );
}
