"use client";

import { Check, Plus } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "@/components/Toast";
import { followCompany, unfollowCompany } from "./actions";

// Follow a company (docs/m9-job-search.md, part 3): its new jobs show on Home. Only the person knows; the company
// never sees who follows it.
export function FollowButton({ orgId, name, following: given, signedIn, next }: { orgId: string; name: string; following: boolean; signedIn: boolean; next: string }) {
  const [following, setFollowing] = useState(given);
  const [pending, start] = useTransition();
  const cls = "inline-flex min-h-10 items-center gap-2 border border-ink px-3 text-meta font-bold hover:bg-canvas rounded-[var(--radius-control)]";
  if (!signedIn) return <Link href={`/login?next=${encodeURIComponent(next)}`} className={cls}><Plus size={16} strokeWidth={2} aria-hidden />Follow</Link>;
  return (
    <button type="button" aria-pressed={following} disabled={pending} aria-busy={pending} className={cls}
      onClick={() => start(async () => {
        const r = following ? await unfollowCompany(orgId) : await followCompany(orgId);
        if (!r.ok) return toast(r.message ?? "That didn't work. Try again.");
        setFollowing(!following);
        toast(following ? `Stopped following ${name}` : `Following ${name}. Their new jobs show on Home.`);
      })}>
      {following ? <Check size={16} strokeWidth={2} aria-hidden /> : <Plus size={16} strokeWidth={2} aria-hidden />}
      {following ? "Following" : "Follow"}
    </button>
  );
}
