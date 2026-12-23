// Sample data for each email, for /admin/emails. Add a sample whenever a template is added.

import { EFFECTIVE_DAY } from "../termsNotice.ts";
import type { Email } from "./layout.ts";
import { applicationSent, newApplicant, stageUpdate, jobAlert, weeklyDigest, taskReminder, inviteAccepted, jobPublished, jobSentBack, reportReceived, teamInvite, agencyInvite, agencyJoined, clientRequest, clientRequestAnswered, interviewInvite, interviewPicked, dataInvite, lowCredits, updateCopies, termsChange } from "./templates.ts";

export function samples(siteUrl: string): { kind: string; name: string; email: Email }[] {
  return [
    { kind: "team_invite", name: "Team invite", email: teamInvite({ company: "Example Co", inviter: "Ana Tran", role: "admin", url: `${siteUrl}/invite/sample`, expiresDays: 7 }) },
    { kind: "data_invite", name: "Invite to try the API", email: dataInvite({ url: `${siteUrl}/data/account` }) },
    { kind: "api_low_credits", name: "API: credits run low", email: lowCredits({ account: "Example Co", left: 380, sales: true, free: "1 January", url: `${siteUrl}/data/account/credits`, siteUrl }) },
    { kind: "api_low_credits_out", name: "API: no credits left, before packs are on sale", email: lowCredits({ account: "Example Co", left: 0, sales: false, free: "1 January", url: `${siteUrl}/data/account/credits`, siteUrl }) },
    { kind: "terms_change", name: "Notice: a change to the Terms", email: termsChange({ day: EFFECTIVE_DAY, siteUrl }) },
    { kind: "api_update_copies", name: "API: a name was taken out of jobs they have", email: updateCopies({ account: "Example Co", jobs: ["5f0c1a52-8a5e-4c1b-9a37-2f8f5d1c7e10", "a3b6f7d2-1c44-4f0e-8e0b-6c2a9d5b3f21"] }) },
    { kind: "invite_accepted", name: "Invite accepted", email: inviteAccepted({ company: "Example Co", member: "Ben Le", teamUrl: `${siteUrl}/employer/team` }) },
    { kind: "agency_invite", name: "Agency invite", email: agencyInvite({ agency: "Example Agency", inviter: "Ana Tran", role: "recruiter", url: `${siteUrl}/invite/sample`, expiresDays: 7 }) },
    { kind: "agency_joined", name: "Agency invite accepted", email: agencyJoined({ agency: "Example Agency", member: "Ben Le", teamUrl: `${siteUrl}/employer/agency/team` }) },
    { kind: "client_request", name: "Agency asks to manage a company (to company owners)", email: clientRequest({ agency: "Example Agency", company: "Example Co", asker: "Ana Tran", url: `${siteUrl}/employer/team` }) },
    { kind: "client_request_answered", name: "Company answered an agency (to the agency)", email: clientRequestAnswered({ agency: "Example Agency", company: "Example Co", accepted: true, url: `${siteUrl}/employer/agency` }) },
    { kind: "job_published", name: "Job published", email: jobPublished({ company: "Example Co", title: "Marketing Manager", jobUrl: `${siteUrl}/jobs/sample`, manageUrl: `${siteUrl}/employer/jobs`, until: "28 November" }) },
    { kind: "report_received", name: "Report (to admins)", email: reportReceived({ job: "Marketing Manager", company: "Example Co", reason: "fee_required", details: "They asked for a training fee.", reviewUrl: `${siteUrl}/admin/reports` }) },
    { kind: "application_sent", name: "Application sent (to candidate)", email: applicationSent({ job: "Marketing Manager", company: "Example Co", cardUrl: `${siteUrl}/app/tracker` }) },
    { kind: "application_sent_agency", name: "Application sent to an agency job (to candidate)", email: applicationSent({ job: "Account Executive", company: "Example Co", agency: "Example Agency", cardUrl: `${siteUrl}/app/tracker` }) },
    { kind: "stage_interviewing_agency", name: "Stage: interviewing, agency job (to candidate)", email: stageUpdate({ company: "Example Co", agency: "Example Agency", job: "Account Executive", stage: "interviewing", cardUrl: `${siteUrl}/app/tracker`, siteUrl }) },
    { kind: "new_applicant", name: "New applicant (to company)", email: newApplicant({ company: "Example Co", job: "Marketing Manager", name: "Mai Nguyen", url: `${siteUrl}/employer/applicants`, siteUrl }) },
    { kind: "stage_interviewing", name: "Stage: interviewing (to candidate)", email: stageUpdate({ company: "Example Co", job: "Marketing Manager", stage: "interviewing", cardUrl: `${siteUrl}/app/tracker`, siteUrl }) },
    { kind: "stage_offer", name: "Stage: offer (to candidate)", email: stageUpdate({ company: "Example Co", job: "Marketing Manager", stage: "offer", cardUrl: `${siteUrl}/app/tracker`, siteUrl }) },
    { kind: "stage_hired", name: "Stage: hired (to candidate)", email: stageUpdate({ company: "Example Co", job: "Marketing Manager", stage: "hired", cardUrl: `${siteUrl}/app/tracker`, siteUrl }) },
    { kind: "stage_rejected", name: "Stage: not moving forward (to candidate)", email: stageUpdate({ company: "Example Co", job: "Marketing Manager", stage: "rejected", cardUrl: `${siteUrl}/app/tracker`, siteUrl }) },
    { kind: "stage_rejected_note", name: "Stage: not moving forward, with a note (to candidate)", email: stageUpdate({ company: "Example Co", job: "Marketing Manager", stage: "rejected", cardUrl: `${siteUrl}/app/tracker`, siteUrl, note: "Thank you for the time you put into this. We went with someone with more B2B experience, and we'd be glad to see you apply again." }) },
    { kind: "interview_invite", name: "Interview invite: pick a time (to candidate)", email: interviewInvite({ company: "Example Co", job: "Marketing Manager", times: ["Thu 4 Dec, 10:00", "Thu 4 Dec, 14:00", "Fri 5 Dec, 11:00"], minutes: 45, message: "We'd like to talk for 45 minutes on video.", cardUrl: `${siteUrl}/app/tracker`, siteUrl }) },
    { kind: "interview_picked", name: "Interview time picked (to company team)", email: interviewPicked({ name: "Hoa Nguyen", job: "Marketing Manager", when: "Thu 4 Dec, 10:00", url: `${siteUrl}/employer/applicants`, siteUrl }) },
    { kind: "job_alert", name: "Saved search alert", email: jobAlert({ name: "Remote SEO jobs", searchUrl: `${siteUrl}/jobs?where=remote`, siteUrl, jobs: [
      { title: "SEO Lead", company: "Example Co", where: "Remote, Vietnam", url: `${siteUrl}/jobs/sample` },
      { title: "Content Marketer", company: "Sample Labs", where: "Hybrid, Ho Chi Minh City", url: `${siteUrl}/jobs/sample-2` },
    ] }) },
    { kind: "weekly_digest", name: "Weekly digest", email: weeklyDigest({ siteUrl,
      featured: [{ title: "Head of Growth", company: "Example Co", where: "Remote, Southeast Asia", url: `${siteUrl}/jobs/sample` }],
      latest: [{ title: "Account Executive", company: "Sample Labs", where: "Singapore", url: `${siteUrl}/jobs/sample-2` }] }) },
    { kind: "task_reminder", name: "Task reminder", email: taskReminder({ tasksUrl: `${siteUrl}/app/tasks`, siteUrl,
      tasks: [{ title: "Send portfolio to Minh", when: "10:00", job: "SEO Lead" }, { title: "Prepare case study", when: "15:00", job: null }] }) },
    { kind: "job_sent_back", name: "Job sent back", email: jobSentBack({ title: "Marketing Manager", note: "Add the countries you can hire from.", editUrl: `${siteUrl}/employer/jobs` }) },
  ];
}
