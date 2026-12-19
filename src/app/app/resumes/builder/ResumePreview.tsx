import { resumeBlocks, type ResumeData, type Template } from "@/lib/resumeBuilder";

// The live preview beside the form. Drawn from the same layout as the PDF (resumeBlocks), at a smaller size.
// The page keeps its paper shape and grows when the résumé runs past one page.
export function ResumePreview({ data, template }: { data: ResumeData; template: Template }) {
  const b = resumeBlocks(data);
  const classic = template === "classic";
  const empty = !b.name && !b.sections.length;
  return (
    <article className={`border border-border bg-surface px-6 py-8 text-ink sm:px-10 sm:py-10 ${data.paper === "a4" ? "aspect-[210/297]" : "aspect-[8.5/11]"} w-full`} aria-label="Résumé preview">
      {empty ? <p className="text-meta text-muted">Your résumé shows here as you type.</p> : null}
      <header className={classic ? "text-center" : ""}>
        {b.name ? <p className="text-card font-bold">{b.name}</p> : null}
        {b.headline ? <p className="mt-0.5 text-meta">{b.headline}</p> : null}
        {b.contact.length ? <p className="mt-1 break-words text-label text-muted">{b.contact.join("  ·  ")}</p> : null}
      </header>
      {b.sections.map((s) => (
        <section key={s.key} className="mt-5">
          <h3 className={`text-label font-bold ${classic ? "border-b border-border pb-1 uppercase tracking-wide" : ""}`}>{s.title}</h3>
          {classic ? null : <div className="mt-1 h-0.5 w-6 bg-ink" aria-hidden />}
          <div className="mt-2 flex flex-col gap-2.5">
            {s.items.map((it, i) => (
              <div key={i} className="text-label">
                {it.heading || it.dates ? (
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 break-words font-bold">{it.heading}</span>
                    {it.dates ? <span className="shrink-0 text-muted">{it.dates}</span> : null}
                  </div>
                ) : null}
                {it.sub ? <p className="break-words text-muted">{it.sub}</p> : null}
                {it.text ? <p className="whitespace-pre-line break-words">{it.text}</p> : null}
                {it.bullets.length ? (
                  <ul className="mt-0.5 list-disc pl-4">
                    {it.bullets.map((x, k) => <li key={k} className="break-words">{x}</li>)}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ))}
    </article>
  );
}
