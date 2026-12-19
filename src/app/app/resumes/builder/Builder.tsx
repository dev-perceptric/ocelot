"use client";

import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { askConfirm, tell } from "@/components/Dialog";
import { Menu } from "@/components/Menu";
import { Select } from "@/components/Select";
import { toast } from "@/components/Toast";
import { Button, Checkbox, Field, IconButton, inputClass, textAreaClass } from "@/components/ui";
import {
  LIMITS, MONTH_NAMES, PAPERS, TEMPLATES, emptyCert, emptyJob, emptyLang, emptyProject, emptySchool, notReady, splitSkills,
  type Cert, type Job, type Lang, type Paper, type Project, type ResumeData, type School, type Template,
} from "@/lib/resumeBuilder";
import { deleteBuild, saveBuild, saveBuildPdf } from "./actions";
import { ResumePreview } from "./ResumePreview";

export type BuildProps = { id: string | null; name: string; template: Template; data: ResumeData; documentId: string | null };

const AUTOSAVE_MS = 1200;
const YEARS_AHEAD = 6;
const FIRST_YEAR = 1950;
const MONTH_DIGITS = 2;
const THIS_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: THIS_YEAR + YEARS_AHEAD - FIRST_YEAR + 1 }, (_, i) => String(THIS_YEAR + YEARS_AHEAD - i));
const MONTH_OPTIONS = [{ value: "", label: "No month" }, ...MONTH_NAMES.map((m, i) => ({ value: String(i + 1).padStart(MONTH_DIGITS, "0"), label: m }))];
const YEAR_OPTIONS = [{ value: "", label: "No year" }, ...YEARS.map((y) => ({ value: y, label: y }))];

type Status = "saved" | "saving" | "unsaved" | "error";
const STATUS_TEXT: Record<Status, string> = { saved: "All changes saved", saving: "Saving", unsaved: "Not saved yet", error: "Changes didn't save. Check your connection." };

// The résumé builder (docs/m11-resume-builder.md): the form on one side, the live preview on the other (stacked on
// smaller screens). Changes save on their own a moment after typing stops.
export function Builder({ build }: { build: BuildProps }) {
  const router = useRouter();
  const [name, setName] = useState(build.name);
  const [template, setTemplate] = useState<Template>(build.template);
  const [data, setData] = useState<ResumeData>(build.data);
  const [status, setStatus] = useState<Status>(build.id ? "saved" : "unsaved");
  const [docId, setDocId] = useState(build.documentId);
  const [busy, setBusy] = useState<"pdf" | "download" | null>(null);
  const idRef = useRef(build.id);
  const latest = useRef({ name, template, data });
  const version = useRef(0);
  const chain = useRef<Promise<boolean>>(Promise.resolve(true));
  const lastSnap = useRef(JSON.stringify({ name: build.name, template: build.template, data: build.data }));

  // Saves are queued one after another, so a new draft is only ever added once.
  const flush = () => {
    const before = chain.current;
    const run = async () => {
      await before;
      const at = version.current;
      setStatus("saving");
      const r = await saveBuild(idRef.current, latest.current);
      if (!r.ok || !r.id) { setStatus("error"); return false; }
      if (!idRef.current) {
        idRef.current = r.id;
        window.history.replaceState(null, "", `/app/resumes/builder/${r.id}`);
      }
      setStatus(at === version.current ? "saved" : "unsaved");
      return true;
    };
    chain.current = run();
    return chain.current;
  };

  useEffect(() => {
    latest.current = { name, template, data };
    // Nothing changed since the page opened or since the last change: no save.
    const snap = JSON.stringify(latest.current);
    if (snap === lastSnap.current) return;
    lastSnap.current = snap;
    version.current += 1;
    setStatus("unsaved");
    const t = setTimeout(() => { void flush(); }, AUTOSAVE_MS);
    return () => clearTimeout(t);
    // flush reads refs only, so it isn't listed.
  }, [name, template, data]);

  const set = <K extends keyof ResumeData>(key: K, value: ResumeData[K]) => setData((d) => ({ ...d, [key]: value }));
  const setContact = (key: keyof ResumeData["contact"], value: string) => setData((d) => ({ ...d, contact: { ...d.contact, [key]: value } }));

  const savePdf = async () => {
    const why = notReady(data);
    if (why) return toast(why);
    setBusy("pdf");
    const ok = await flush();
    const r = ok && idRef.current ? await saveBuildPdf(idRef.current) : { ok: false, message: "That didn't save. Try again." };
    setBusy(null);
    if (!r.ok) return toast(r.message ?? "That didn't save. Try again.");
    if ("documentId" in r && r.documentId) setDocId(r.documentId);
    const how = "how" in r ? r.how : "new";
    toast(how === "updated" ? "Résumé updated in your list" : "Résumé added to your list", { label: "Open Résumés", onClick: () => router.push("/app/resumes") });
    if ("missing" in r && r.missing?.length) {
      await tell({ title: "Some letters are missing from the PDF", body: `The font can't draw these: ${r.missing.join(" ")}. Write them in Latin letters, or upload your own PDF for this résumé.` });
    }
  };

  const download = async () => {
    const why = notReady(data);
    if (why) return toast(why);
    setBusy("download");
    const ok = await flush();
    setBusy(null);
    if (!ok || !idRef.current) return toast("That didn't save. Try again.");
    window.open(`/app/resumes/builder/${idRef.current}/pdf`, "_self");
  };

  const remove = async () => {
    if (!idRef.current) return router.push("/app/resumes");
    const yes = await askConfirm({
      title: "Delete this draft?",
      body: docId ? "The PDF you saved stays in your résumés. You won't be able to edit it here again." : "What you typed here will be gone.",
      confirm: "Delete draft", danger: true,
    });
    if (!yes) return;
    const r = await deleteBuild(idRef.current);
    if (!r.ok) return toast(r.message ?? "That didn't delete. Try again.");
    toast("Draft deleted");
    router.push("/app/resumes");
  };

  const ready = Boolean(data.contact.name.trim());

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <Link href="/app/resumes" className="text-meta underline">Résumés</Link>
          <h1 className="mt-1 text-title font-bold">Build a résumé</h1>
          <p className="mt-1 text-meta text-muted" role="status">{STATUS_TEXT[status]}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={download} disabled={!ready || busy !== null} aria-busy={busy === "download"}>Download PDF</Button>
          <Button onClick={savePdf} disabled={!ready || busy !== null} aria-busy={busy === "pdf"}>{docId ? "Update in my résumés" : "Save to my résumés"}</Button>
          <Menu label="More actions" items={[{ label: "Delete draft", onSelect: remove, danger: true }]} />
        </div>
      </div>
      <p className="mt-3 max-w-[720px] text-meta text-muted">
        {docId
          ? "This résumé is in your list, ready to pick when you apply. After changes, update it there too."
          : "Save it to your résumés to use it when you apply. Only you can see this form. Companies only get the PDF you send them."}
        {ready ? null : " Add your name to make a PDF."}
      </p>
      <a href="#preview" className="mt-2 inline-flex min-h-11 items-center font-bold underline xl:hidden">See the preview</a>

      <div className="mt-6 grid gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card title="Layout">
            <Field label="Name in your résumé list" htmlFor="b-name">
              <input id="b-name" className={inputClass} value={name} maxLength={LIMITS.short} onChange={(e) => setName(e.target.value)} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Style" htmlFor="b-template">
                <Select id="b-template" value={template} options={TEMPLATES} onChange={(v) => setTemplate(v === "modern" ? "modern" : "classic")} />
              </Field>
              <Field label="Page size" htmlFor="b-paper">
                <Select id="b-paper" value={data.paper} options={PAPERS} onChange={(v) => set("paper", (v === "a4" ? "a4" : "letter") as Paper)} />
              </Field>
            </div>
          </Card>

          <Card title="Contact">
            <div className="grid gap-4 sm:grid-cols-2">
              <Text id="c-name" label="Full name" value={data.contact.name} onChange={(v) => setContact("name", v)} />
              <Text id="c-city" label="City" value={data.contact.city} onChange={(v) => setContact("city", v)} />
              <Text id="c-email" label="Email" type="email" value={data.contact.email} onChange={(v) => setContact("email", v)} />
              <Text id="c-phone" label="Phone" type="tel" value={data.contact.phone} onChange={(v) => setContact("phone", v)} max={40} />
            </div>
            <Links links={data.contact.links} onChange={(links) => setData((d) => ({ ...d, contact: { ...d.contact, links } }))} />
          </Card>

          <Card title="About you">
            <Text id="headline" label="Headline" hint="The role you want, like Growth marketer" value={data.headline} onChange={(v) => set("headline", v)} max={LIMITS.line} />
            <Area id="summary" label="Summary" hint="Two to four lines on what you do best" value={data.summary} onChange={(v) => set("summary", v)} max={LIMITS.summary} />
          </Card>

          <Entries<Job> title="Experience" add="Add a job" items={data.experience} max={LIMITS.jobs} make={emptyJob}
            label={(j) => j.title || j.company || "New job"} onChange={(v) => set("experience", v)}
            render={(j, up) => (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Text id={`j-title-${j.id}`} label="Job title" value={j.title} onChange={(v) => up({ title: v })} />
                  <Text id={`j-company-${j.id}`} label="Company" value={j.company} onChange={(v) => up({ company: v })} />
                  <Text id={`j-place-${j.id}`} label="Place" hint="City, or Remote" value={j.place} onChange={(v) => up({ place: v })} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <MonthField id={`j-start-${j.id}`} label="Started" value={j.start} onChange={(v) => up({ start: v })} />
                  {j.current ? null : <MonthField id={`j-end-${j.id}`} label="Ended" value={j.end} onChange={(v) => up({ end: v })} />}
                </div>
                <Checkbox id={`j-now-${j.id}`} label="I work here now" checked={j.current} onChange={(e) => up({ current: e.target.checked, end: "" })} />
                <Area id={`j-bullets-${j.id}`} label="What you did" hint={`One point per line, up to ${LIMITS.bullets}. Start with a verb and add numbers where you can.`}
                  value={j.bullets.join("\n")} onChange={(v) => up({ bullets: v.split("\n").slice(0, LIMITS.bullets) })} />
              </>
            )} />

          <Entries<School> title="Education" add="Add a school" items={data.education} max={LIMITS.schools} make={emptySchool}
            label={(s) => s.degree || s.school || "New school"} onChange={(v) => set("education", v)}
            render={(s, up) => (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Text id={`s-school-${s.id}`} label="School" value={s.school} onChange={(v) => up({ school: v })} />
                  <Text id={`s-degree-${s.id}`} label="Degree or course" value={s.degree} onChange={(v) => up({ degree: v })} />
                  <Text id={`s-place-${s.id}`} label="Place" value={s.place} onChange={(v) => up({ place: v })} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <MonthField id={`s-start-${s.id}`} label="Started" value={s.start} onChange={(v) => up({ start: v })} />
                  <MonthField id={`s-end-${s.id}`} label="Finished" value={s.end} onChange={(v) => up({ end: v })} />
                </div>
                <Area id={`s-notes-${s.id}`} label="Notes" hint="Honors or classes that matter for the job" value={s.notes} onChange={(v) => up({ notes: v })} max={LIMITS.notes} />
              </>
            )} />

          <Card title="Skills">
            <Skills skills={data.skills} onChange={(v) => set("skills", v)} />
          </Card>

          <Entries<Project> title="Projects" optional add="Add a project" items={data.projects} max={LIMITS.projects} make={emptyProject}
            label={(p) => p.name || "New project"} onChange={(v) => set("projects", v)}
            render={(p, up) => (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Text id={`p-name-${p.id}`} label="Project" value={p.name} onChange={(v) => up({ name: v })} />
                  <Text id={`p-link-${p.id}`} label="Link" value={p.link} onChange={(v) => up({ link: v })} max={LIMITS.line} />
                </div>
                <Area id={`p-about-${p.id}`} label="About it" value={p.about} onChange={(v) => up({ about: v })} max={LIMITS.about} />
              </>
            )} />

          <Entries<Cert> title="Certifications" optional add="Add a certification" items={data.certifications} max={LIMITS.certs} make={emptyCert}
            label={(c) => c.name || "New certification"} onChange={(v) => set("certifications", v)}
            render={(c, up) => (
              <div className="grid gap-4 sm:grid-cols-2">
                <Text id={`cert-name-${c.id}`} label="Certification" value={c.name} onChange={(v) => up({ name: v })} />
                <Text id={`cert-issuer-${c.id}`} label="Given by" value={c.issuer} onChange={(v) => up({ issuer: v })} />
                <Field label="Year" htmlFor={`cert-year-${c.id}`}>
                  <Select id={`cert-year-${c.id}`} value={c.year} options={YEAR_OPTIONS} placeholder="No year" onChange={(v) => up({ year: v ?? "" })} />
                </Field>
              </div>
            )} />

          <Entries<Lang> title="Languages" optional add="Add a language" items={data.languages} max={LIMITS.langs} make={emptyLang}
            label={(l) => l.name || "New language"} onChange={(v) => set("languages", v)}
            render={(l, up) => (
              <div className="grid gap-4 sm:grid-cols-2">
                <Text id={`l-name-${l.id}`} label="Language" value={l.name} onChange={(v) => up({ name: v })} max={60} />
                <Text id={`l-level-${l.id}`} label="Level" hint="Native, Fluent, Working or Basic" value={l.level} onChange={(v) => up({ level: v })} max={60} />
              </div>
            )} />
        </div>

        <div className="min-w-0">
          <div className="xl:sticky xl:top-6">
            <h2 id="preview" className="mb-3 scroll-mt-6 text-card font-bold">Preview</h2>
            <ResumePreview data={data} template={template} />
            <p className="mt-3 text-meta text-muted">One column of plain text, so hiring software can read every word.</p>
          </div>
        </div>
      </div>
    </>
  );
}

// ---------- Parts ----------

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border border-border bg-surface p-5 rounded-[var(--radius-card)]">
      <h2 className="text-card font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Hint({ id, text }: { id: string; text?: string }) {
  return text ? <p id={`${id}-hint`} className="-mt-1 text-meta text-muted">{text}</p> : null;
}

function Text({ id, label, value, onChange, hint, type = "text", max = LIMITS.short }: {
  id: string; label: string; value: string; onChange: (v: string) => void; hint?: string; type?: string; max?: number;
}) {
  return (
    <Field label={label} htmlFor={id}>
      <input id={id} type={type} className={inputClass} value={value} maxLength={max} aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(e) => onChange(e.target.value)} />
      <Hint id={id} text={hint} />
    </Field>
  );
}

function Area({ id, label, value, onChange, hint, max }: { id: string; label: string; value: string; onChange: (v: string) => void; hint?: string; max?: number }) {
  return (
    <Field label={label} htmlFor={id}>
      <textarea id={id} className={textAreaClass} value={value} maxLength={max} aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(e) => onChange(e.target.value)} />
      <Hint id={id} text={hint} />
    </Field>
  );
}

// A month and year as "2024-03" or "2024". The month is optional.
function MonthField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  const [year = "", month = ""] = value.split("-");
  const join = (y: string, m: string) => {
    if (!y) return "";
    return m ? `${y}-${m}` : y;
  };
  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-2 text-meta font-bold">{label}</legend>
      <div className="grid grid-cols-2 gap-2">
        <Select id={`${id}-m`} aria-label={`${label}: month`} value={month} options={MONTH_OPTIONS} placeholder="Month" onChange={(m) => onChange(join(year || String(THIS_YEAR), m ?? ""))} />
        <Select id={`${id}-y`} aria-label={`${label}: year`} value={year} options={YEAR_OPTIONS} placeholder="Year" onChange={(y) => onChange(join(y ?? "", y ? month : ""))} />
      </div>
    </fieldset>
  );
}

function Links({ links, onChange }: { links: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-meta font-bold">Links</p>
      <p className="-mt-1 text-meta text-muted">Like LinkedIn or a portfolio. Up to {LIMITS.links}.</p>
      {links.map((l, i) => (
        <div key={i} className="flex items-center gap-2">
          <input aria-label={`Link ${i + 1}`} className={inputClass} value={l} maxLength={LIMITS.line} onChange={(e) => onChange(links.map((x, k) => (k === i ? e.target.value : x)))} />
          <IconButton label={`Remove link ${i + 1}`} onClick={() => onChange(links.filter((_, k) => k !== i))}><Trash2 size={20} strokeWidth={1.75} aria-hidden /></IconButton>
        </div>
      ))}
      {links.length < LIMITS.links ? <button type="button" className="min-h-11 self-start font-bold underline" onClick={() => onChange([...links, ""])}>Add a link</button> : null}
    </div>
  );
}

function Skills({ skills, onChange }: { skills: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState(skills.join(", "));
  return (
    <Field label="Your skills" htmlFor="skills">
      <textarea id="skills" className={`${textAreaClass} min-h-24`} value={text} aria-describedby="skills-hint"
        onChange={(e) => { setText(e.target.value); onChange(splitSkills(e.target.value)); }} />
      <Hint id="skills" text={`Separate them with commas, like SQL, Figma, Excel, Spanish. Up to ${LIMITS.skills}. Use the words from job posts you want.`} />
    </Field>
  );
}

// A list of entries (jobs, schools and so on) people can add, remove and move up or down.
function Entries<T extends { id: string }>({ title, add, items, max, make, label, onChange, render, optional }: {
  title: string; add: string; items: T[]; max: number; make: () => T; label: (item: T) => string;
  onChange: (items: T[]) => void; render: (item: T, update: (patch: Partial<T>) => void) => ReactNode; optional?: boolean;
}) {
  const move = (i: number, by: number) => {
    const next = [...items];
    const [it] = next.splice(i, 1);
    next.splice(i + by, 0, it);
    onChange(next);
  };
  const remove = async (i: number) => {
    const it = items[i];
    const filled = Object.entries(it).some(([k, v]) => k !== "id" && (Array.isArray(v) ? v.some(Boolean) : typeof v === "string" && v.trim()));
    if (filled && !(await askConfirm({ title: `Remove ${label(it)}?`, confirm: "Remove", danger: true }))) return;
    onChange(items.filter((_, k) => k !== i));
  };
  return (
    <section className="flex flex-col gap-4 border border-border bg-surface p-5 rounded-[var(--radius-card)]">
      <div>
        <h2 className="text-card font-bold">{title}</h2>
        {optional && !items.length ? <p className="mt-1 text-meta text-muted">Optional. Leave it empty and it won&apos;t show.</p> : null}
      </div>
      {items.map((it, i) => (
        <div key={it.id} className="flex flex-col gap-4 border-t border-border pt-4 first:border-t-0 first:pt-0">
          <div className="flex items-center justify-between gap-2">
            <p className="min-w-0 truncate font-bold">{label(it)}</p>
            <div className="flex shrink-0 items-center">
              <IconButton label={`Move ${label(it)} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={20} strokeWidth={1.75} aria-hidden /></IconButton>
              <IconButton label={`Move ${label(it)} down`} disabled={i === items.length - 1} onClick={() => move(i, 1)}><ArrowDown size={20} strokeWidth={1.75} aria-hidden /></IconButton>
              <IconButton label={`Remove ${label(it)}`} onClick={() => remove(i)}><Trash2 size={20} strokeWidth={1.75} aria-hidden /></IconButton>
            </div>
          </div>
          {render(it, (patch) => onChange(items.map((x, k) => (k === i ? { ...x, ...patch } : x))))}
        </div>
      ))}
      {items.length < max ? <Button variant="outline" className="self-start" onClick={() => onChange([...items, make()])}>{add}</Button> : null}
    </section>
  );
}
