import type { Scene } from "@/components/data/SignalStage";
import type { Example } from "@/lib/home/data";
import { capital } from "@/lib/home/signals";
import type { SignalPage } from "@/lib/signalPages";

// A signal and its live example, ready for the moving card at the top of the signals pages.
export const sceneOf = (s: SignalPage, e: Example): Scene => ({
  name: s.name, means: s.means, company: e.company, logo: e.logo, title: e.job?.title ?? capital(e.note), job: e.job?.slug ?? null, quote: e.quote,
});
