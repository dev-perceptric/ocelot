import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Workspace } from "@/components/Workspace";
import { currentUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Ocelot API", robots: { index: false } };

// The signed-in side for people who buy job data (docs/m16-jobs-api.md). Not linked from the site until the API opens.
export default async function DataLayout({ children }: { children: React.ReactNode }) {
  const { user } = await currentUser();
  if (!user) redirect("/login?next=/data/account");
  return (
    <Workspace email={user.email ?? ""} space="Ocelot API" switchTo={{ href: "/dashboard", label: "Back to Ocelot" }}
      nav={[{ href: "/data/account", label: "Keys and use", icon: "key", exact: true }, { href: "/data/account/credits", label: "Credits", icon: "billing" }, { href: "/data/account/start", label: "First steps", icon: "guide" }]}>
      {children}
    </Workspace>
  );
}
