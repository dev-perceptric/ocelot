// Every email Ocelot sends, one function each. Add new ones here and to /admin/emails.

import { layout, optionalFooter, type Email } from "./layout.ts";

const ROLE: Record<string, string> = { owner: "an owner", admin: "an admin", member: "a member" };

export function teamInvite(o: { company: string; inviter: string; role: string; url: string; expiresDays: number }): Email {
  const title = `Join ${o.company} on Ocelot`;
  return {
    subject: `${o.inviter} invited you to ${o.company} on Ocelot`,
    pref: null,
    ...layout({
      title,
      preview: `${o.inviter} invited you to hire with ${o.company}.`,
      blocks: [
        { p: `${o.inviter} invited you to join ${o.company} as ${ROLE[o.role] ?? "a member"}. You'll see the company's jobs and applicants.` },
        { button: { label: "Accept invite", url: o.url } },
        { small: `This invite works for ${o.expiresDays} days. Sign in with this email address to accept it.` },
      ],
    }),
  };
}

export function inviteAccepted(o: { company: string; member: string; teamUrl: string }): Email {
  return {
    subject: `${o.member} joined ${o.company} on Ocelot`,
    pref: null,
    ...layout({
      title: `${o.member} joined ${o.company}`,
      preview: `${o.member} accepted your invite.`,
      blocks: [
        { p: `${o.member} accepted your invite and can now see ${o.company}'s jobs and applicants.` },
        { button: { label: "View team", url: o.teamUrl } },
      ],
    }),
  };
}

// To someone an admin invited to try the API before it opens (docs/m16-jobs-api.md).
export function dataInvite(o: { url: string }): Email {
  return {
    subject: "You're invited to try the Ocelot API",
    pref: null,
    ...layout({
      title: "Try the Ocelot API",
      preview: "Live jobs and company data, in your own app.",
      blocks: [
        { p: "You're one of the first people to try it. The API lets your own app or spreadsheet ask Ocelot for live jobs from companies' career pages. You can also ask which companies use a tool, what they're working on and who they're hiring." },
        { p: "Log in with this email address and name your account. You'll get 250 free credits every month. A job uses 1 credit, and a company with its tools and signals uses 3. A short guide shows you how to get your first ones." },
        { button: { label: "Set up your account", url: o.url } },
        { small: "Got a question, or something isn't working? Reply to this email. What you tell us now helps shape it for everyone." },
      ],
    }),
  };
}

// To the owner of an API account, once each time credits run low (070_data_orders.sql decides when).
// sales: whether packs can be bought. free: the day the next free credits arrive.
export function lowCredits(o: { account: string; left: number; sales: boolean; free: string; url: string; siteUrl: string }): Email {
  const left = o.left.toLocaleString("en-US");
  const title = o.left ? `You have ${left} API ${o.left === 1 ? "credit" : "credits"} left` : "You're out of API credits";
  const what = o.left
    ? `${o.account} has ${left} ${o.left === 1 ? "credit" : "credits"} left for the Ocelot API. If a search costs more than that, you'll get an error in place of the results, and nothing is charged.`
    : `${o.account} has used all of its credits for the Ocelot API. Until more arrive, a search that finds anything new gives you an error, and nothing is charged.`;
  return {
    subject: title,
    pref: "api_credits",
    ...layout({
      title,
      preview: what,
      blocks: [
        { p: what },
        { p: "Counting matches stays free, and so do the jobs and companies you got in the last 90 days, so those keep working." },
        { p: `Your next 250 free credits arrive on ${o.free}. ${o.sales ? "If you need more before then, you can add a pack. You pay once, and it lasts 12 months." : "If you need more before then to keep testing, reply to this email and we'll help."}` },
        { button: { label: o.sales ? "Add credits" : "See your credits", url: o.url } },
      ],
      footer: optionalFooter(o.siteUrl),
    }),
  };
}

// To an API customer who has jobs with a name in them that someone asked us to take out (072_api_launch.sql). The name
// itself isn't in the email. Always sent: the API terms ask for it, in section 6.
export function updateCopies(o: { account: string; jobs: string[] }): Email {
  const n = o.jobs.length, shown = o.jobs.slice(0, 200);
  const what = n === 1 ? "a job" : `${n.toLocaleString("en-US")} jobs`;
  return {
    subject: `Please update ${what} from the Ocelot API`,
    pref: null,
    ...layout({
      title: `Please update ${what}`,
      preview: "Someone asked us to take their details out of a job post.",
      blocks: [
        { p: `Someone asked us to take their details out of ${n === 1 ? "a job post" : "some job posts"}. We've done that, and ${o.account} has a copy from before.` },
        { p: `Please get ${n === 1 ? "this job" : "these jobs"} again with GET /v1/jobs/{id}, and replace your copy within 7 days. It's free, because you already have ${n === 1 ? "it" : "them"}. If you don't need ${n === 1 ? "it" : "them"} any more, you can delete your copy instead.` },
        { p: `${n === 1 ? "The job's id" : "The jobs' ids"}: ${shown.join(", ")}${n > shown.length ? `, and ${(n - shown.length).toLocaleString("en-US")} more. Reply to this email and we'll send you the whole list.` : ""}` },
        { small: "Section 6 of the API terms at joinocelot.com/terms/api says more about this. If you have a question, reply to this email and we'll help." },
      ],
    }),
  };
}

// To everyone with an account, before an important change to /terms takes effect. Section 10.2 promises it, so it's always
// sent. It says the same as Section 11, in plain words.
export function termsChange(o: { day: string; siteUrl: string }): Email {
  return {
    subject: `A change to Ocelot's Terms on ${o.day}`,
    pref: null,
    ...layout({
      title: "We're adding a section to our Terms",
      preview: `It says which law applies, and it takes effect on ${o.day}.`,
      blocks: [
        { p: `We're adding one new section to Ocelot's Terms of Service. It takes effect on ${o.day}, and you don't need to do anything.` },
        { p: "The new Section 11 says that the law of Delaware, in the United States, applies to the Terms. We chose it because Perceptric LLC, the company that runs Ocelot, is registered there. If you and Ocelot ever disagree, we'd first try to sort it out in writing for 30 days. After that, the courts in Delaware would decide." },
        { p: "If you use Ocelot for yourself, such as to look for a job, you keep the consumer protections you have where you live. If the law there lets you go to your local courts, you still can." },
        { p: "We've also rewritten the rest of the Terms in formal legal language, and added our company's name and address. The rules themselves are the same as before." },
        { button: { label: "Read the Terms", url: `${o.siteUrl}/terms#law` } },
        { p: `If you keep using Ocelot from ${o.day}, it means you accept the change. If you'd rather not, you can delete your account in Settings at any time.` },
        { small: "We're sending this to everyone with an account, because we promised to tell you before an important change. If you have a question, reply to this email and we'll help." },
      ],
    }),
  };
}

const AGENCY_ROLE: Record<string, string> = { owner: "an owner", admin: "an admin", recruiter: "a recruiter" };

export function agencyInvite(o: { agency: string; inviter: string; role: string; url: string; expiresDays: number }): Email {
  return {
    subject: `${o.inviter} invited you to ${o.agency} on Ocelot`,
    pref: null,
    ...layout({
      title: `Join ${o.agency} on Ocelot`,
      preview: `${o.inviter} invited you to recruit with ${o.agency}.`,
      blocks: [
        { p: `${o.inviter} invited you to join the agency ${o.agency} as ${AGENCY_ROLE[o.role] ?? "a recruiter"}. You'll see the jobs and applicants of the agency's clients.` },
        { button: { label: "Accept invite", url: o.url } },
        { small: `This invite works for ${o.expiresDays} days. Sign in with this email address to accept it.` },
      ],
    }),
  };
}

export function agencyJoined(o: { agency: string; member: string; teamUrl: string }): Email {
  return {
    subject: `${o.member} joined ${o.agency} on Ocelot`,
    pref: null,
    ...layout({
      title: `${o.member} joined ${o.agency}`,
      preview: `${o.member} accepted your invite.`,
      blocks: [
        { p: `${o.member} accepted your invite and can now work on ${o.agency}'s clients.` },
        { button: { label: "View team", url: o.teamUrl } },
      ],
    }),
  };
}

// To a company's owners: an agency asks to run its hiring.
export function clientRequest(o: { agency: string; company: string; asker: string; url: string }): Email {
  return {
    subject: `${o.agency} asked to manage ${o.company}'s hiring on Ocelot`,
    pref: null,
    ...layout({
      title: `${o.agency} wants to manage ${o.company}'s hiring`,
      preview: `Say yes or no on your Team page.`,
      blocks: [
        { p: `${o.asker} at the recruiting agency ${o.agency} asked to manage ${o.company} on Ocelot.` },
        { p: `If you say yes, the agency's staff can post jobs for ${o.company} and see its applicants and hiring notes. They can't change your team or delete the company, and you can remove the agency at any time.` },
        { button: { label: "Answer the request", url: o.url } },
        { small: "Nothing changes until you say yes." },
      ],
    }),
  };
}

// To the person who asked: the company's answer.
export function clientRequestAnswered(o: { agency: string; company: string; accepted: boolean; url: string }): Email {
  const title = o.accepted ? `${o.company} is now a client of ${o.agency}` : `${o.company} said no to ${o.agency}`;
  return {
    subject: `${title} on Ocelot`,
    pref: null,
    ...layout({
      title,
      preview: o.accepted ? "You can post jobs for them now." : "Nothing changed.",
      blocks: [
        { p: o.accepted
          ? `${o.company} accepted your request. Your agency can post jobs for ${o.company} and see its applicants.`
          : `${o.company} declined your request. Your agency has no access to ${o.company}.` },
        { button: { label: "View clients", url: o.url } },
      ],
    }),
  };
}

export function jobPublished(o: { company: string; title: string; jobUrl: string; manageUrl: string; until: string }): Email {
  return {
    subject: `${o.title} is live on Ocelot`,
    pref: null,
    ...layout({
      title: `${o.title} is live`,
      preview: `Candidates can find ${o.title} on Ocelot now.`,
      blocks: [
        { p: `${o.company}'s job ${o.title} passed review and is live on Ocelot until ${o.until}.` },
        { button: { label: "View the job", url: o.jobUrl } },
        { small: `Manage it any time: ${o.manageUrl}` },
      ],
    }),
  };
}

export function jobSentBack(o: { title: string; note: string; editUrl: string }): Email {
  return {
    subject: `${o.title} needs an update before it goes live`,
    pref: null,
    ...layout({
      title: "Your listing needs an update",
      preview: `${o.title} needs a change before it can go live.`,
      blocks: [
        { p: `${o.title} needs an update before it can go live on Ocelot.` },
        { p: `What to change: ${o.note}` },
        { button: { label: "Edit the job", url: o.editUrl } },
        { small: "After you edit it, send it for review again." },
      ],
    }),
  };
}

export const REPORT_REASONS: Record<string, string> = {
  scam: "Scam or fake job",
  fee_required: "Asks candidates to pay",
  misleading: "Misleading details",
  expired: "Already filled or closed",
  other: "Something else",
};

// To Ocelot's admins, so scams come down fast.
export function reportReceived(o: { job: string; company: string; reason: string; details: string; reviewUrl: string }): Email {
  return {
    subject: `Report: ${REPORT_REASONS[o.reason] ?? o.reason}, ${o.job} at ${o.company}`,
    pref: null,
    ...layout({
      title: "A job was reported",
      preview: `${o.job} at ${o.company}: ${REPORT_REASONS[o.reason] ?? o.reason}`,
      blocks: [
        { p: `${o.job} at ${o.company} was reported: ${REPORT_REASONS[o.reason] ?? o.reason}.` },
        ...(o.details ? [{ p: `Details: ${o.details}` }] : []),
        { button: { label: "Open reports", url: o.reviewUrl } },
      ],
    }),
  };
}

// agency: the recruiting agency that posted the job for the company, when there is one.
export function applicationSent(o: { job: string; company: string; cardUrl: string; agency?: string | null }): Email {
  return {
    subject: `Your application to ${o.company} was sent`,
    pref: null,
    ...layout({
      title: "Application sent",
      preview: `${o.job} at ${o.company}`,
      blocks: [
        { p: o.agency
          ? `We sent your application for ${o.job} at ${o.company} to ${o.agency}, the recruiting agency hiring for ${o.company}. Both can see it. When they move it forward, you'll see it on the job's card in your tracker.`
          : `We sent your application for ${o.job} to ${o.company}. When they move it forward, you'll see it on the job's card in your tracker.` },
        { button: { label: "View in My search", url: o.cardUrl } },
      ],
    }),
  };
}

export function newApplicant(o: { company: string; job: string; name: string; url: string; siteUrl: string }): Email {
  return {
    subject: `New applicant for ${o.job}: ${o.name}`,
    pref: "new_applicants",
    ...layout({
      title: `${o.name} applied`,
      preview: `${o.name} applied for ${o.job} at ${o.company}.`,
      blocks: [
        { p: `${o.name} applied for ${o.job} at ${o.company}.` },
        { button: { label: "View applicant", url: o.url } },
      ],
      footer: optionalFooter(o.siteUrl),
    }),
  };
}

// The hiring stages a candidate hears about. Reviewing stays inside the company.
export const STAGE_EMAIL = ["interviewing", "offer", "hired", "rejected"] as const;
export type StageEmail = (typeof STAGE_EMAIL)[number];

export function stageUpdate(o: { company: string; job: string; stage: StageEmail; cardUrl: string; siteUrl: string; agency?: string | null; note?: string | null }): Email {
  const copy: Record<StageEmail, { subject: string; title: string; p: string }> = {
    interviewing: {
      subject: `${o.company} would like to interview you`,
      title: "Invited to interview",
      p: `${o.company} moved your application for ${o.job} to interviews. Watch your email and phone for their message about times.`,
    },
    offer: {
      subject: `Offer stage at ${o.company}`,
      title: "Offer stage",
      p: `${o.company} moved your application for ${o.job} to the offer stage.`,
    },
    hired: {
      subject: `Hired at ${o.company}`,
      title: "Congratulations",
      p: `${o.company} marked you as hired for ${o.job}.`,
    },
    rejected: {
      subject: `Update on your application to ${o.company}`,
      title: "Application update",
      p: `${o.company} has decided not to move forward with your application for ${o.job}. Thank you for applying through Ocelot.`,
    },
  };
  const c = copy[o.stage];
  return {
    subject: c.subject,
    pref: "application_updates",
    ...layout({
      title: c.title,
      preview: c.p,
      blocks: [
        { p: c.p },
        ...(o.note ? [{ p: `A note from ${o.company}:` }, { p: o.note }] : []),
        ...(o.agency ? [{ small: `${o.agency}, a recruiting agency, handles this hiring for ${o.company}.` }] : []),
        { button: { label: "View in My search", url: o.cardUrl } },
      ],
      footer: optionalFooter(o.siteUrl),
    }),
  };
}

export type JobLine = { title: string; company: string; where: string; url: string };
const lines = (jobs: JobLine[]) => jobs.map((j) => ({ title: j.title, line: [j.company, j.where].filter(Boolean).join(", "), url: j.url }));

export function jobAlert(o: { name: string; jobs: JobLine[]; searchUrl: string; siteUrl: string }): Email {
  const n = o.jobs.length;
  return {
    subject: `${n === 1 ? "1 new job" : `${n} new jobs`} for ${o.name}`,
    pref: "job_alerts",
    ...layout({
      title: `New jobs for ${o.name}`,
      preview: o.jobs.map((j) => j.title).slice(0, 3).join(", "),
      blocks: [{ list: lines(o.jobs) }, { button: { label: "See all matches", url: o.searchUrl } }],
      footer: optionalFooter(o.siteUrl),
    }),
  };
}

export function weeklyDigest(o: { featured: JobLine[]; latest: JobLine[]; siteUrl: string }): Email {
  return {
    subject: "This week's jobs on Ocelot",
    pref: "weekly_digest",
    ...layout({
      title: "This week's jobs",
      preview: [...o.featured, ...o.latest].map((j) => j.title).slice(0, 3).join(", "),
      blocks: [
        ...(o.featured.length ? [{ small: "Featured" }, { list: lines(o.featured) }] : []),
        ...(o.latest.length ? [{ small: "New this week" }, { list: lines(o.latest) }] : []),
        { button: { label: "Find jobs", url: `${o.siteUrl}/jobs` } },
      ],
      footer: optionalFooter(o.siteUrl),
    }),
  };
}

export function taskReminder(o: { tasks: { title: string; when: string; job: string | null }[]; tasksUrl: string; siteUrl: string }): Email {
  const n = o.tasks.length;
  return {
    subject: n === 1 ? `Today: ${o.tasks[0].title}` : `${n} tasks for today`,
    pref: "task_reminders",
    ...layout({
      title: "Today in your job search",
      preview: o.tasks.map((t) => t.title).join(", "),
      blocks: [
        { list: o.tasks.map((t) => ({ title: t.title, line: [t.when, t.job].filter(Boolean).join(", "), url: o.tasksUrl })) },
        { button: { label: "Open tasks", url: o.tasksUrl } },
      ],
      footer: optionalFooter(o.siteUrl),
    }),
  };
}

// ---------- Interview invites (docs/m10-hiring.md, part 4) ----------

// To the candidate: the times offered, in their own time zone, and where to pick one.
export function interviewInvite(o: { company: string; job: string; times: string[]; minutes: number; message: string; cardUrl: string; siteUrl: string; agency?: string | null }): Email {
  const p = `${o.company} would like to interview you for ${o.job}. Pick the time that works best: it goes straight into your tracker.`;
  return {
    subject: `${o.company} would like to interview you`,
    pref: "application_updates",
    ...layout({
      title: "Pick an interview time",
      preview: p,
      blocks: [
        { p },
        ...(o.message ? [{ p: o.message }] : []),
        { small: `${o.minutes} minutes. Times offered: ${o.times.join("; ")}.` },
        ...(o.agency ? [{ small: `${o.agency}, a recruiting agency, handles this hiring for ${o.company}.` }] : []),
        { button: { label: "Pick a time", url: o.cardUrl } },
      ],
      footer: optionalFooter(o.siteUrl),
    }),
  };
}

// To the company's team: the candidate picked a time.
export function interviewPicked(o: { name: string; job: string; when: string; url: string; siteUrl: string }): Email {
  const p = `${o.name} picked ${o.when} for their interview for ${o.job}.`;
  return {
    subject: `${o.name} picked an interview time`,
    pref: "new_applicants",
    ...layout({ title: "Interview time picked", preview: p, blocks: [{ p }, { button: { label: "Open applicant", url: o.url } }], footer: optionalFooter(o.siteUrl) }),
  };
}
