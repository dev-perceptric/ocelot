import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { cleanResume } from "@/lib/resumeBuilder";
import { currentUser } from "@/lib/supabase/server";
import { Builder } from "../Builder";

export const metadata: Metadata = { title: "Build a résumé" };
export const dynamic = "force-dynamic";

export default async function EditResume({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await currentUser();
  if (!user) redirect(`/login?next=/app/resumes/builder/${id}`);
  const { data: b } = await supabase.from("resume_builds").select("id, name, template, data, document_id").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!b) notFound();
  // A résumé made here and later deleted from the list no longer counts as saved.
  const { data: doc } = b.document_id
    ? await supabase.from("documents").select("id").eq("id", b.document_id).is("deleted_at", null).maybeSingle()
    : { data: null };
  return <Builder build={{ id: b.id, name: b.name, template: b.template === "modern" ? "modern" : "classic", data: cleanResume(b.data), documentId: doc?.id ?? null }} />;
}
