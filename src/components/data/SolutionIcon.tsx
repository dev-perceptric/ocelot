import { Banknote, Briefcase, Building2, ChartLine, CodeXml, Database, HeartPulse, Layers, Megaphone, Send, ShoppingCart, TrendingUp, UserPlus, Users } from "lucide-react";

const ICONS: Record<string, typeof Users> = {
  "find-customers": Send, "enrich-accounts": Database, "build-into-your-product": Layers, "market-research": ChartLine, "job-boards": Briefcase,
  "sales-software": Building2, agencies: Megaphone, recruiters: Users, investors: TrendingUp,
  software: CodeXml, staffing: UserPlus, "financial-services": Banknote, healthcare: HeartPulse, retail: ShoppingCart,
};
export function SolutionIcon({ slug, size = 18 }: { slug: string; size?: number }) {
  const Icon = ICONS[slug] ?? Layers;
  return <Icon size={size} aria-hidden />;
}
