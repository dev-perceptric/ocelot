"use client";

import { FilePen, FileText } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { askConfirm, askText, Modal } from "@/components/Dialog";
import { FileDrop } from "@/components/FileDrop";
import { Menu } from "@/components/Menu";
import { Select } from "@/components/Select";
import { toast } from "@/components/Toast";
import { Button, Checkbox, Tag } from "@/components/ui";
import { RESUME_EXT, RESUME_MAX, RESUME_TYPES, areaName, fileSize, type ResumeType } from "@/lib/resumes";
import { CATEGORIES } from "@/lib/taxonomy";
import { createClient } from "@/lib/supabase/browser";
import { addResume, deleteResume, renameResume, setCardResume, setDefaultResume, setResumeAreas } from "./actions";

export type Resume = {
  id: string; name: string; mime_type: string; size_bytes: number; added: string; used: number; sent: boolean;
  areas: string[]; isDefault: boolean; best: boolean; old: boolean; stats: { sent: number; interviews: number; offers: number };
  buildId: string | null; // made in the résumé builder
};
export type Draft = { id: string; name: string; edited: string };

// Résumés started in the builder that aren't in the list yet.
export function BuildList({ drafts }: { drafts: Draft[] }) {
  return (
    <section className="mt-8">
      <h2 className="text-card font-bold">In the builder</h2>
      <p className="mt-1 text-meta text-muted">Not in your list yet. Open one and choose Save to my résumés.</p>
      <ul className="mt-3 divide-y divide-border border border-border bg-surface rounded-[var(--radius-card)]">
        {drafts.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <span className="flex min-w-0 items-center gap-3">
              <FilePen size={20} strokeWidth={1.75} aria-hidden className="shrink-0" />
              <span className="min-w-0">
                <span className="block break-words font-bold">{d.name}</span>
                <span className="block text-meta text-muted">Edited {d.edited}</span>
              </span>
            </span>
            <Link href={`/app/resumes/builder/${d.id}`} className="min-h-11 content-center px-2 font-bold underline">Keep building</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function UploadResume({ userId, label = "Upload résumé", variant }: { userId: string; label?: string; variant?: "outline" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const upload = async (file: File) => {
    setBusy(true);
    const path = `${userId}/${crypto.randomUUID()}.${RESUME_EXT[file.type as ResumeType]}`;
    const { error } = await createClient().storage.from("resumes").upload(path, file, { contentType: file.type });
    const r = error ? { ok: false, message: "That file didn't upload. Try again." } : await addResume(path, file.name);
    setBusy(false);
    if (!r.ok) return toast(r.message ?? "That file didn't upload. Try again.");
    setOpen(false);
    toast(r.areas?.length ? `Résumé uploaded. Tagged for ${r.areas.map(areaName).join(" and ")} from its text. Change it any time.` : "Résumé uploaded");
    router.refresh();
  };

  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)}>{label}</Button>
      <Modal open={open} onClose={() => !busy && setOpen(false)} title="Upload a résumé">
        <FileDrop label="Résumé file" accept={RESUME_TYPES} maxBytes={RESUME_MAX} onFile={upload} disabled={busy}
          hint={busy ? "Uploading" : undefined} />
      </Modal>
    </>
  );
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// Each résumé as a card: what it is, the job areas it's for, and how it has done.
export function ResumeList({ resumes }: { resumes: Resume[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Resume | null>(null);
  const rename = async (r: Resume) => {
    const name = await askText({ title: "Rename résumé", label: "Name", initial: r.name, confirm: "Save name" });
    if (name === null) return;
    const res = await renameResume(r.id, name);
    toast(res.ok ? "Name saved" : res.message ?? "That didn't save. Try again.");
    if (res.ok) router.refresh();
  };
  const makeDefault = async (r: Resume) => {
    const res = await setDefaultResume(r.id);
    toast(res.ok ? `${r.name} is now your default` : res.message ?? "That didn't save. Try again.");
    if (res.ok) router.refresh();
  };
  const remove = async (r: Resume) => {
    const ok = await askConfirm({
      title: `Delete ${r.name}?`,
      body: r.sent ? "Companies you sent it to keep their copy." : r.used ? `It's picked on ${r.used === 1 ? "1 job" : `${r.used} jobs`} in your tracker. Those cards will show no résumé.` : undefined,
      confirm: "Delete résumé", danger: true,
    });
    if (!ok) return;
    const res = await deleteResume(r.id);
    toast(res.ok ? "Résumé deleted" : res.message ?? "That didn't delete. Try again.");
    if (res.ok) router.refresh();
  };

  return (
    <>
      <ul className="flex flex-col gap-3">
        {resumes.map((r) => {
          const rate = r.stats.sent ? Math.round((r.stats.interviews / r.stats.sent) * 100) : 0;
          return (
            <li key={r.id} className="grid gap-5 border border-border bg-surface p-5 rounded-[var(--radius-card)] md:grid-cols-[minmax(0,1fr)_240px]">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <FileText size={20} strokeWidth={1.75} aria-hidden className="shrink-0" />
                  <a href={`/app/resumes/${r.id}/download`} className="min-w-0 break-words text-card font-bold underline-offset-2 hover:underline">{r.name}</a>
                  {r.isDefault ? <Tag>Default</Tag> : null}
                  {r.best ? <Tag tone="success">Best results</Tag> : null}
                  {r.buildId ? <Tag>Made in Ocelot</Tag> : null}
                </div>
                <p className="mt-1 text-meta text-muted">{RESUME_TYPES[r.mime_type as ResumeType] ?? "File"} · {fileSize(r.size_bytes)} · Added {r.added}</p>
                {r.old ? <p className="mt-3 flex flex-wrap items-center gap-2 text-meta"><Tag tone="warning">Over 6 months old</Tag>Add recent work before you send it again.</p> : null}
                <p className="mt-4 text-meta font-bold">Use it for</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {r.areas.length ? r.areas.map((a) => <Tag key={a} tone="info">{areaName(a)}</Tag>) : <span className="text-meta text-muted">No job areas yet. Ocelot uses your default for these.</span>}
                  <button type="button" onClick={() => setEditing(r)} className="min-h-11 px-2 text-meta font-bold underline">Choose job areas</button>
                </div>
              </div>
              <div>
                <p className="text-meta font-bold">Results</p>
                <p className="mt-1 font-bold">{r.stats.sent ? `Sent to ${plural(r.stats.sent, "job", "jobs")}` : "Not sent yet"}</p>
                {r.stats.sent ? (
                  <>
                    <p className="text-meta text-muted">{plural(r.stats.interviews, "interview", "interviews")} · {plural(r.stats.offers, "offer", "offers")}</p>
                    <div className="mt-2 h-2 overflow-hidden bg-canvas rounded-full" role="img" aria-label={`${rate}% led to an interview`}>
                      <div className="h-full bg-ink" style={{ width: `${rate}%` }} />
                    </div>
                    <p className="mt-1 text-meta text-muted">{rate}% led to an interview</p>
                  </>
                ) : null}
                <div className="mt-3 flex items-center gap-2">
                  {r.isDefault ? null : <Button variant="outline" className="min-h-10 px-3 text-meta" onClick={() => makeDefault(r)}>Make default</Button>}
                  <Menu label={`Actions for ${r.name}`} items={[
                    { label: "Download", onSelect: () => { window.open(`/app/resumes/${r.id}/download`, "_self"); } },
                    ...(r.buildId ? [{ label: "Edit in builder", href: `/app/resumes/builder/${r.buildId}` }] : []),
                    { label: "Rename", onSelect: () => rename(r) },
                    { label: "Choose job areas", onSelect: () => setEditing(r) },
                    { label: "Delete", onSelect: () => remove(r), danger: true },
                  ]} />
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-meta text-muted">Results count every job in your tracker sent with that résumé, including jobs you applied to outside Ocelot. Only you can see them.</p>
      {editing ? <AreaPicker resume={editing} onClose={() => setEditing(null)} /> : null}
    </>
  );
}

// Which job areas a résumé is for. Ocelot picks it for jobs in those areas.
function AreaPicker({ resume, onClose }: { resume: Resume; onClose: () => void }) {
  const router = useRouter();
  const [picked, setPicked] = useState(resume.areas);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    const r = await setResumeAreas(resume.id, picked);
    setBusy(false);
    if (!r.ok) return toast(r.message ?? "That didn't save. Try again.");
    toast("Job areas saved");
    onClose();
    router.refresh();
  };
  return (
    <Modal open onClose={() => !busy && onClose()} title={`Job areas for ${resume.name}`} footer={
      <>
        <Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button onClick={save} disabled={busy} aria-busy={busy}>Save job areas</Button>
      </>
    }>
      <p className="text-body text-muted">When you apply to a job in one of these areas, Ocelot picks this résumé.</p>
      <div className="mt-3 grid gap-x-4 sm:grid-cols-2">
        {CATEGORIES.map((c) => (
          <Checkbox key={c.slug} id={`area-${resume.id}-${c.slug}`} label={c.name} checked={picked.includes(c.slug)}
            onChange={(e) => setPicked(e.target.checked ? [...picked, c.slug] : picked.filter((x) => x !== c.slug))} />
        ))}
      </div>
    </Modal>
  );
}

// On a tracker card: which résumé went with this job. With none picked, Ocelot suggests one.
export function CardResume({ itemId, value, resumes, suggested = null }: {
  itemId: string; value: string | null; resumes: { id: string; name: string }[]; suggested?: { id: string; name: string; reason: string } | null;
}) {
  const [current, setCurrent] = useState(value ?? "");
  const pick = async (picked: string | null) => {
    const next = picked ?? "";
    const before = current;
    setCurrent(next);
    const r = await setCardResume(itemId, next || null);
    if (!r.ok) { setCurrent(before); toast(r.message ?? "That didn't save. Try again."); }
    else toast("Résumé saved");
  };
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={`resume-${itemId}`} className="text-meta font-bold">Résumé used</label>
      <Select id={`resume-${itemId}`} value={current} onChange={pick} placeholder="None"
        options={[{ value: "", label: "None" }, ...resumes.map((r) => ({ value: r.id, label: r.name }))]} />
      {current ? <a href={`/app/resumes/${current}/download`} className="text-meta underline">Download</a>
        : suggested ? (
          <p className="text-meta text-muted">
            Ocelot suggests <span className="font-bold text-ink">{suggested.name}</span>, {suggested.reason}.{" "}
            <button type="button" className="font-bold text-ink underline" onClick={() => pick(suggested.id)}>Use it</button>
          </p>
        ) : null}
    </div>
  );
}
