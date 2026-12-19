import Link from "next/link";
import { FileText } from "lucide-react";
import { ButtonLink } from "@/components/ui";

// On Home while the person has no résumé: one small card pointing to the builder (docs/m11-resume-builder.md).
export function ResumeNudge() {
  return (
    <section className="mt-6 flex flex-wrap items-center justify-between gap-4 border border-border bg-surface p-5 rounded-[var(--radius-card)]">
      <div className="flex min-w-0 items-start gap-3">
        <FileText size={24} strokeWidth={1.75} aria-hidden className="mt-0.5 shrink-0" />
        <div className="min-w-0">
          <h2 className="text-card font-bold">Add your résumé</h2>
          <p className="mt-1 text-body text-muted">Build one here from a simple form in a few minutes, or <Link href="/app/resumes" className="font-bold text-ink underline">upload the one you have</Link>.</p>
        </div>
      </div>
      <ButtonLink href="/app/resumes/builder" variant="outline">Build a résumé</ButtonLink>
    </section>
  );
}
