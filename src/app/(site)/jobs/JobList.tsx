"use client";

import { ExternalLink, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { JobCard, savedToast, type CardState } from "@/components/JobCard";
import { JobDescription } from "@/components/JobDescription";
import { CompanyLogo, IconButton, Loading, Tag } from "@/components/ui";
import { CATEGORY, EMPLOYMENT, SENIORITY, formatSalary, formatWhere, postedAgo } from "@/lib/jobs";
import type { Note } from "@/lib/matches";
import type { JobWithOrg } from "@/lib/queries";
import { roleName } from "@/lib/taxonomy";
import { ApplyButton, OcelotApply, SaveButton } from "./[slug]/SaveApply";
import { hideCompany, hideJob, jobPanel, unhideCompany, unhideJob, type PanelJob } from "./actions";
import { saveJob } from "@/app/app/tracker/actions";
import { FollowButton } from "./FollowButton";
import { toast } from "@/components/Toast";

// Find jobs on a wide screen works like a mail app: the list on the left, the job open on the right. The open job is
// in the address (?job=slug), so it can be shared and the back button works. Up and down arrows (or j and k) move
// through the list; Esc closes the panel. On a phone, a job opens its own page.
const WIDE = "(min-width: 1024px)";

function setJobParam(slug: string | null, replace = false) {
  const url = new URL(window.location.href);
  if (slug) url.searchParams.set("job", slug);
  else url.searchParams.delete("job");
  window.history[replace ? "replaceState" : "pushState"](null, "", url.pathname + url.search);
}

// panelTop keeps the open job's panel clear of a sticky bar above the list; end goes under the last card. With
// autoOpen off, the list fills the width and the panel opens only when someone picks a job.
// Signed in on Find jobs (docs/m9-job-search.md, part 2): viewed jobs are dimmed, jobs already in the tracker from
// another site say so, and each card can hide the job or its company (with Undo). With a job open, S saves it and
// H hides it; ? shows the keys.
export function JobList({ jobs: given, states: givenStates, signedIn, panelTop = "top-6 max-h-[calc(100vh-3rem)]", end, autoOpen = true, notes = {}, viewed = [], outside = {}, hideable = false }: {
  jobs: JobWithOrg[]; states: Record<string, CardState>; signedIn: boolean; panelTop?: string; end?: React.ReactNode; autoOpen?: boolean;
  notes?: Record<string, Note[]>; // how each job fits the person's job matches
  viewed?: string[]; // job ids the person opened before
  outside?: Record<string, CardState>; // jobs already in the tracker as a card from another site
  hideable?: boolean;
}) {
  const [hidden, setHidden] = useState<{ jobs: string[]; orgs: string[] }>({ jobs: [], orgs: [] });
  const jobs = useMemo(() => given.filter((j) => !hidden.jobs.includes(j.id) && !hidden.orgs.includes(j.org_id)), [given, hidden]);
  const [savedNow, setSavedNow] = useState<Record<string, CardState>>({});
  const states = useMemo(() => ({ ...givenStates, ...savedNow }), [givenStates, savedNow]);
  const [opened, setOpened] = useState<string[]>([]);
  const seen = useMemo(() => new Set([...viewed, ...opened]), [viewed, opened]);
  const [keysShown, setKeysShown] = useState(false);
  const params = useSearchParams();
  const pathname = usePathname();
  const [wide, setWide] = useState(false);
  // Closing the panel holds for this search only: a new search opens it again.
  const others = new URLSearchParams(params);
  others.delete("job");
  const listKey = `${pathname}?${others}`;
  const [closedFor, setClosedFor] = useState<string | null>(null);
  const closed = closedFor === listKey;
  const setClosed = (on: boolean) => setClosedFor(on ? listKey : null);
  const asked = params.get("job");
  const open = wide && !closed && jobs.length ? (asked ?? (autoOpen ? jobs[0].slug : null)) : null;
  const listRef = useRef<HTMLDivElement>(null);
  const openId = jobs.find((j) => j.slug === open)?.id;
  // The job open now is dimmed once the person moves on.
  const [lastOpen, setLastOpen] = useState<string | undefined>(undefined);
  if (signedIn && openId !== lastOpen) {
    setLastOpen(openId);
    if (lastOpen && !opened.includes(lastOpen)) setOpened([...opened, lastOpen]);
  }

  useEffect(() => {
    const mq = window.matchMedia(WIDE);
    const update = () => setWide(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const select = useCallback((slug: string, replace = false) => {
    setClosedFor(null);
    setJobParam(slug, replace);
    // Focus follows the open job, so keyboard focus and the panel never point at different jobs.
    const link = listRef.current?.querySelector<HTMLAnchorElement>(`[data-slug="${slug}"] h3 a`);
    link?.focus({ preventScroll: true });
    link?.closest("[data-slug]")?.scrollIntoView({ block: "nearest" });
  }, []);

  const hide = useCallback(async (job: JobWithOrg, what: "job" | "company") => {
    const company = job.org?.name ?? "this company";
    const put = (on: boolean) => setHidden((h) => what === "job"
      ? { ...h, jobs: on ? [...h.jobs, job.id] : h.jobs.filter((x) => x !== job.id) }
      : { ...h, orgs: on ? [...h.orgs, job.org_id] : h.orgs.filter((x) => x !== job.org_id) });
    // The next job opens in the panel when the open one goes away.
    if (open === job.slug) {
      const i = jobs.findIndex((j) => j.slug === job.slug);
      const next = jobs.slice(i + 1).concat(jobs.slice(0, i)).find((j) => what === "job" ? j.id !== job.id : j.org_id !== job.org_id);
      if (next) setJobParam(next.slug, true);
    }
    put(true);
    const r = what === "job" ? await hideJob(job.id) : await hideCompany(job.org_id);
    if (!r.ok) { put(false); toast(r.message ?? "That didn't work. Try again."); return; }
    toast(what === "job" ? "Hidden. You won't see this job again." : `Hidden all jobs from ${company}.`, {
      label: "Undo",
      onClick: () => { put(false); void (what === "job" ? unhideJob(job.id) : unhideCompany(job.org_id)); },
    });
  }, [open, jobs]);

  const saveOpen = useCallback(async () => {
    const job = jobs.find((j) => j.slug === open);
    if (!job || states[job.id]) return;
    const r = await saveJob(job.id);
    if (r.ok && r.id) { setSavedNow((s) => ({ ...s, [job.id]: { id: r.id!, stage: "saved" } })); savedToast(r.id); }
    else toast(r.message ?? "That didn't save.");
  }, [jobs, open, states]);

  useEffect(() => {
    if (!wide) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || (t && (t.closest("input, textarea, select, [contenteditable], [role=dialog], [role=listbox], [data-panel]")))) return;
      if (e.key === "Escape" && open) { setClosedFor(listKey); setJobParam(null, true); return; }
      if (signedIn && e.key === "?") { setKeysShown((v) => !v); return; }
      if (signedIn && open && (e.key === "s" || e.key === "h")) {
        e.preventDefault();
        if (e.key === "s") void saveOpen();
        else if (hideable) { const job = jobs.find((j) => j.slug === open); if (job) void hide(job, "job"); }
        return;
      }
      const down = e.key === "ArrowDown" || e.key === "j", up = e.key === "ArrowUp" || e.key === "k";
      // Arrows move between jobs only while one is open; otherwise they scroll the page as usual.
      if ((!down && !up) || !open) return;
      const i = Math.max(0, jobs.findIndex((j) => j.slug === open));
      const next = jobs[Math.min(jobs.length - 1, Math.max(0, i + (down ? 1 : -1)))];
      if (next && next.slug !== open) { e.preventDefault(); select(next.slug, true); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [wide, open, jobs, select, listKey, signedIn, hideable, hide, saveOpen]);

  return (
    // minmax(0, ...) columns keep a long title or place from pushing a card past the edge of a phone screen.
    <div className={`mt-4 grid grid-cols-[minmax(0,1fr)] gap-6 ${open ? "lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]" : ""}`}>
      <div ref={listRef} className="grid grid-cols-[minmax(0,1fr)] content-start gap-4">
        {signedIn && wide ? (
          <p className="text-meta text-muted">
            {keysShown ? <>With a job open: <Kbd>J</Kbd> <Kbd>K</Kbd> next and previous, <Kbd>S</Kbd> save{hideable ? <>, <Kbd>H</Kbd> hide</> : null}, <Kbd>Esc</Kbd> close. <button type="button" className="underline" onClick={() => setKeysShown(false)}>Hide keys</button></>
              : <button type="button" className="underline" onClick={() => setKeysShown(true)}>Keyboard keys</button>}
          </p>
        ) : null}
        {jobs.map((job) => (
          <div key={job.id} data-slug={job.slug} className="scroll-mb-4 scroll-mt-40">
            <JobCard job={job} company={job.org?.name ?? ""} agency={job.org?.agency?.name} logo={job.org?.logo_url} state={states[job.id] ?? null} signedIn={signedIn}
              selected={open === job.slug} notes={notes[job.id]} seen={seen.has(job.id)} outside={outside[job.id] ?? null}
              onHide={hideable ? (what) => void hide(job, what) : undefined}
              onOpen={(e) => {
                if (!window.matchMedia(WIDE).matches || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                e.preventDefault();
                select(job.slug);
              }} />
          </div>
        ))}
        {end}
      </div>
      {open ? (
        <aside aria-label="Job details" className="hidden lg:block">
          <div className={`sticky ${panelTop} overflow-y-auto overscroll-contain border border-border bg-surface rounded-[var(--radius-card)]`}>
            <JobPanel slug={open} onClose={() => { setClosed(true); setJobParam(null, true); }} />
          </div>
        </aside>
      ) : null}
    </div>
  );
}

const cache = new Map<string, Promise<PanelJob | null>>();

function JobPanel({ slug, onClose }: { slug: string; onClose: () => void }) {
  const [data, setData] = useState<{ slug: string; job: PanelJob | null } | null>(null);
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    if (!cache.has(slug)) cache.set(slug, jobPanel(slug).catch(() => { cache.delete(slug); return null; }));
    cache.get(slug)!.then((job) => { if (live) setData({ slug, job }); });
    top.current?.parentElement?.scrollTo({ top: 0 });
    return () => { live = false; };
  }, [slug]);

  const loaded = data?.slug === slug ? data.job : undefined;
  return (
    <div ref={top} className="p-6 md:p-8" aria-live="polite" aria-busy={loaded === undefined}>
      {loaded === undefined ? (
        <PanelSkeleton />
      ) : loaded === null ? (
        <div className="flex flex-col items-start gap-3">
          <p className="text-card font-bold">This job isn&apos;t available.</p>
          <p className="text-body text-muted">It may have closed. Pick another job from the list.</p>
        </div>
      ) : (
        <PanelBody p={loaded} onClose={onClose} />
      )}
    </div>
  );
}

export function PanelSkeleton() {
  return (
    <div role="status" aria-label="Loading job" className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <div className="size-10 animate-pulse bg-canvas motion-reduce:animate-none rounded-[var(--radius-control)]" />
        <div className="h-5 w-40 animate-pulse bg-canvas motion-reduce:animate-none rounded-[var(--radius-control)]" />
      </div>
      <div className="h-8 w-3/4 animate-pulse bg-canvas motion-reduce:animate-none rounded-[var(--radius-control)]" />
      <div className="flex gap-3">
        <div className="h-11 w-48 animate-pulse bg-canvas motion-reduce:animate-none rounded-[var(--radius-control)]" />
        <div className="h-11 w-32 animate-pulse bg-canvas motion-reduce:animate-none rounded-[var(--radius-control)]" />
      </div>
      <Loading lines={6} />
    </div>
  );
}

function PanelBody({ p, onClose }: { p: PanelJob; onClose: () => void }) {
  const { job, org, questions } = p;
  const salary = formatSalary(job);
  const live = job.status === "published";
  const facts = [
    job.role ? roleName(job.role) : job.category && CATEGORY[job.category],
    job.employment_type && EMPLOYMENT[job.employment_type],
    job.seniority && SENIORITY[job.seniority],
  ].filter(Boolean) as string[];
  const props = {
    jobId: job.id, slug: job.slug, title: job.title, company: org.name, applyUrl: job.apply_method === "external" ? job.apply_url : null,
    signedIn: p.signedIn, card: p.card,
  };
  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <CompanyLogo name={org.name} src={org.logo_url} size={40} />
          <Link href={`/companies/${org.slug}`} className="text-body font-bold underline">{org.name}</Link>
          {org.business_verified_at ? <Tag tone="success">Company verified</Tag> : null}
          {p.signedIn ? <FollowButton orgId={p.orgId} name={org.name} following={p.following} signedIn next={`/jobs/${job.slug}`} /> : null}
        </div>
        <div className="-mr-3 -mt-3 flex shrink-0">
          <Link href={`/jobs/${job.slug}`} aria-label="Open the full job page" title="Open the full job page"
            className="flex size-11 items-center justify-center hover:bg-canvas rounded-[var(--radius-control)]">
            <ExternalLink size={18} strokeWidth={1.75} aria-hidden />
          </Link>
          <IconButton label="Close" onClick={onClose}><X size={20} strokeWidth={1.75} aria-hidden /></IconButton>
        </div>
      </div>
      <h2 className="mt-4 text-section-sm font-bold">
        <Link href={`/jobs/${job.slug}`} className="hover:underline">{job.title}</Link>
      </h2>
      <p className="mt-2 text-body">{formatWhere(job)}</p>
      {salary ? <p className="mt-1 text-body font-bold">{salary}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        {facts.map((f) => <Tag key={f}>{f}</Tag>)}
        {!live ? <Tag>This role has closed</Tag> : null}
      </div>
      {live ? (
        <div className="sticky top-0 z-10 -mx-6 mt-5 flex flex-wrap items-center gap-3 border-b border-border bg-surface px-6 py-3 md:-mx-8 md:px-8">
          {job.apply_method === "ocelot" ? <OcelotApply slug={job.slug} signedIn={p.signedIn} applied={p.applied} /> : <ApplyButton {...props} hint={false} />}
          <SaveButton {...props} />
          {job.published_at ? <span className="text-meta text-muted">Posted {postedAgo(job.published_at).toLowerCase()}</span> : null}
        </div>
      ) : null}
      <div className="mt-6">
        <JobDescription text={job.description} />
      </div>
      {questions.length && job.apply_method === "ocelot" ? (
        <section className="mt-8">
          <h3 className="text-card font-bold">Questions you&apos;ll answer when you apply</h3>
          <ol className="mt-3 list-decimal pl-6 text-body">{questions.map((q) => <li key={q} className="mt-1">{q}</li>)}</ol>
        </section>
      ) : null}
      {p.similar.length ? (
        <section className="mt-8 border-t border-border pt-6">
          <h3 className="text-card font-bold">Similar jobs</h3>
          <ul className="mt-2">
            {p.similar.map((x) => (
              <li key={x.slug} className="border-t border-border py-3 first:border-t-0">
                <Link href={`/jobs/${x.slug}`} className="font-bold hover:underline">{x.title}</Link>
                <p className="text-meta text-muted">{[x.company, x.salary].filter(Boolean).join(" · ")}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <p className="mt-8"><Link href={`/jobs/${job.slug}`} className="text-body font-bold underline">Open the full job page</Link></p>
    </>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="border border-b-2 border-input-border bg-surface px-1.5 font-[family-name:var(--font-ui)] text-label font-bold text-ink rounded-[var(--radius-control)]">{children}</kbd>;
}
