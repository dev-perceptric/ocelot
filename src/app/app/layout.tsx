import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Workspace } from "@/components/Workspace";
import { currentUser } from "@/lib/supabase/server";
import { readStatus } from "@/lib/searchStatus";
import { hasPrefs, prefsFromProfile } from "@/lib/matches";
import { StatusPicker } from "./SearchStatus";

export const metadata: Metadata = { title: "My search", robots: { index: false } };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await currentUser();
  if (!user) redirect("/login?next=/app");
  const { data: me } = await supabase.from("profiles").select("search_status, match_areas, open_to, work_countries, match_levels, match_min_pay").eq("id", user.id).maybeSingle();
  return (
    <Workspace
      email={user.email ?? ""}
      space="Job search"
      bottom={<StatusPicker id="status-side" status={readStatus(me?.search_status)} />}
      switchTo={{ href: "/employer", label: "Switch to hiring" }}
      nav={[
        { href: "/app", label: "Home", icon: "dashboard", exact: true },
        // Find jobs stays in the workspace, with Use my profile on once matches are set (docs/m9-job-search.md).
        { href: hasPrefs(prefsFromProfile(me)) ? "/app/jobs?mine=1" : "/app/jobs", label: "Find jobs", icon: "search" },
        { href: "/app/tracker", label: "Tracker", icon: "tracker", section: "Your search" },
        { href: "/app/tasks", label: "Tasks", icon: "tasks", section: "Your search" },
        { href: "/app/resumes", label: "Résumés", icon: "resume", section: "You" },
        { href: "/app/profile", label: "Profile", icon: "profile", section: "You" },
        { href: "/app/settings", label: "Settings", icon: "settings", section: "You" },
      ]}
    >
      {children}
    </Workspace>
  );
}
