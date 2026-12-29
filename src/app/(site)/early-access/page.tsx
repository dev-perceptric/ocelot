import type { Metadata } from "next";
import Link from "next/link";
import { Photo } from "@/components/home/parts";
import { isUse } from "@/lib/earlyAccess";
import { AskForm } from "./AskForm";

export const metadata: Metadata = {
  title: "Early access to hiring data",
  description: "Ask for early access to Ocelot's hiring and tech data. The API is in testing now, with live jobs, the tools companies use and the people they're hiring.",
  alternates: { canonical: "/early-access" },
};

export default async function EarlyAccess({ searchParams }: { searchParams: Promise<{ use?: string | string[] }> }) {
  const { use } = await searchParams;
  return (
    <section className="bg-canvas">
      <div className="mx-auto grid max-w-[1200px] items-start gap-10 px-5 py-14 md:px-8 md:py-20 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
        <div>
          <h1 className="text-display-sm font-black md:text-section">Be one of the first to try Ocelot&apos;s <span className="highlight">hiring data.</span></h1>
          <p className="mt-6 text-lede text-muted">
            Find companies by what their job posts say. You can look up who&apos;s hiring for HubSpot or getting ready for SOC 2, and see the post behind each match.
          </p>
          <h2 className="mt-8 text-card font-bold">In testing now</h2>
          <p className="mt-2 text-body text-muted">
            Our API, which lets your own software ask Ocelot for data, can search live jobs and the companies behind them. A small group is using it for free, and we&apos;re fixing what they find before we open it to everyone. You&apos;re welcome to <Link href="/docs/api" className="underline">read the API docs</Link> today, so you can see if it fits your plans.
          </p>
          <h2 className="mt-6 text-card font-bold">Still being built</h2>
          <p className="mt-2 text-body text-muted">
            A company search for this website and datasets you can download are on the way. We&apos;re also planning alerts, a CRM connection and a way to ask from an AI assistant.
          </p>
          <p className="mt-6 text-body text-muted">
            There&apos;s nothing to pay for yet. Tell us how you&apos;d use the data, because that helps us decide what to build next, and we&apos;ll email you when there&apos;s something for you to try.
          </p>
          <Photo name="team" alt="Four people talking around a table in a bright office" className="mt-8 hidden max-h-[320px] w-full object-cover rounded-[var(--radius-card)] lg:block" />
        </div>
        <div className="border border-border bg-surface p-6 rounded-[var(--radius-card)] md:p-8"><AskForm use={isUse(use) ? use : undefined} /></div>
      </div>
    </section>
  );
}
