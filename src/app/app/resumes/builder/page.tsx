import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { startingResume } from "@/lib/myBuilds";
import { currentUser } from "@/lib/supabase/server";
import { Builder } from "./Builder";

export const metadata: Metadata = { title: "Build a résumé" };
export const dynamic = "force-dynamic";

// A new résumé in the builder, started from the person's profile. Nothing is stored until they type.
export default async function NewResume() {
  const { supabase, user } = await currentUser();
  if (!user) redirect("/login?next=/app/resumes/builder");
  const data = await startingResume(supabase, user.id, user.email ?? "");
  return <Builder build={{ id: null, name: data.contact.name ? `${data.contact.name} résumé` : "My résumé", template: "classic", data, documentId: null }} />;
}
