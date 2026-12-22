import { AppWindow, ArrowLeftRight, Briefcase, Building2, CalendarClock, ChartLine, Flag, Gauge, Globe, Layers, Lightbulb, Plug, ScrollText, Store, Tag, Target, Truck, UserPlus, UserStar, Users, Wrench } from "lucide-react";

const ICONS: Record<string, typeof Users> = {
  tools: Layers, hiring: Briefcase, plans: Flag,
  "uses-a-competitor": ArrowLeftRight, "works-with-your-product": Plug, "right-foundation": Layers, "buys-your-kind-of-tool": AppWindow,
  "hires-for-a-tool": Wrench, "uses-a-tool-widely": ChartLine,
  "hires-your-buyer": Target, "first-hire": UserPlus, "growing-team": Users, "new-leader": UserStar, "opening-new-places": Store, "entering-new-markets": Globe,
  "problem-you-solve": Lightbulb, "names-your-category": Tag, "rules-to-meet": ScrollText, "big-project": CalendarClock, "works-in-your-field": Building2,
  "equipment-to-run": Truck, "goals-and-numbers": Gauge,
};
export function SignalIcon({ slug, size = 18 }: { slug: string; size?: number }) {
  const Icon = ICONS[slug] ?? Flag;
  return <Icon size={size} aria-hidden />;
}
