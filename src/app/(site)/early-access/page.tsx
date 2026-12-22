import type { Metadata } from "next";
import { Photo } from "@/components/home/parts";
import { isUse } from "@/lib/earlyAccess";
import { AskForm } from "./AskForm";

export const metadata: Metadata = {
  title: "Early access to hiring data",
  description: "Ask for early access to Ocelot's hiring and tech data: the tools companies use and the people they're hiring, read from live job posts.",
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
            We&apos;re building a search for companies, based on what their job posts say. You could look up everyone hiring for HubSpot or getting ready for SOC 2, and see the post behind each match.
          </p>
          <p className="mt-4 text-body text-muted">
            It isn&apos;t open yet, so there&apos;s nothing to pay for. Tell us how you&apos;d use it, because that helps us decide what to build first.
          </p>
          <Photo name="team" alt="Four people talking around a table in a bright office" className="mt-8 hidden max-h-[320px] w-full object-cover rounded-[var(--radius-card)] lg:block" />
        </div>
        <div className="border border-border bg-surface p-6 rounded-[var(--radius-card)] md:p-8"><AskForm use={isUse(use) ? use : undefined} /></div>
      </div>
    </section>
  );
}
