"use client";

import { useTransition } from "react";
import { askConfirm, askText } from "@/components/Dialog";
import { toast } from "@/components/Toast";
import { Button } from "@/components/ui";
import * as A from "./actions";

type Result = { ok: boolean; message?: string };

function Act({ label, variant = "outline", run, okText }: { label: string; variant?: "outline" | "danger" | "secondary"; run: () => Promise<Result | null>; okText: string }) {
  const [pending, start] = useTransition();
  return (
    <Button variant={variant} disabled={pending} aria-busy={pending}
      onClick={() => start(async () => { const r = await run(); if (r) toast(r.ok ? okText : r.message ?? "That didn't work."); })}>
      {label}
    </Button>
  );
}

export function CompanyActions({ id, name, verified, trusted, suspended }: { id: string; name: string; verified: boolean; trusted: boolean; suspended: boolean }) {
  return (
    <div className="flex flex-wrap gap-3">
      {verified ? (
        <Act label="Remove Company verified" okText="Label removed" run={async () =>
          (await askConfirm({ title: `Remove Company verified from ${name}?`, confirm: "Remove label", danger: true })) ? A.unverifyCompany(id) : null} />
      ) : (
        <Act label="Mark Company verified" okText="Marked Company verified" run={async () => {
          const note = await askText({ title: `Verify ${name}`, label: "What did you check?", confirm: "Mark verified" });
          return note ? A.verifyCompany(id, note) : null;
        }} />
      )}
      <Act label={trusted ? "Stop trusting" : "Mark trusted"} okText={trusted ? "No longer trusted" : "Marked trusted"} run={() => A.setTrusted(id, !trusted)} />
      {suspended ? (
        <Act label="Lift suspension" okText="Suspension lifted" run={async () =>
          (await askConfirm({ title: `Lift the suspension on ${name}?`, body: "Its live jobs show on Ocelot again.", confirm: "Lift suspension" })) ? A.unsuspendCompany(id) : null} />
      ) : (
        <Act label="Suspend company" variant="danger" okText="Company suspended" run={async () => {
          const reason = await askText({ title: `Suspend ${name}`, label: "Reason (kept in the audit log)", confirm: "Suspend company" });
          return reason ? A.suspendCompany(id, reason) : null;
        }} />
      )}
    </div>
  );
}

// Leaves a company out of the jobs API when it asks, and puts it back.
export function LeaveOut({ id, name, hidden }: { id: string; name: string; hidden: boolean }) {
  return hidden ? (
    <Act label="Put back in the API" okText="Back in the API" run={async () =>
      (await askConfirm({ title: `Send ${name}'s jobs through the API again?`, confirm: "Put back" })) ? A.showInApi(id) : null} />
  ) : (
    <Act label="Leave out of the API" okText="Left out of the API" run={async () => {
      const note = await askText({ title: `Leave ${name} out of the API`, label: "Who asked, and how?", confirm: "Leave out" });
      return note ? A.hideFromApi(id, note) : null;
    }} />
  );
}

export function InviteToApi() {
  return (
    <Act label="Invite someone" okText="Invited. The email is on its way." run={async () => {
      const email = await askText({ title: "Invite someone to try the API", label: "Email address they log in with", confirm: "Send invite" });
      return email ? A.inviteToApi(email) : null;
    }} />
  );
}

export function Uninvite({ email }: { email: string }) {
  return (
    <Act label="Remove" okText="Invite removed" run={async () =>
      (await askConfirm({ title: `Remove the invite for ${email}?`, body: "If they already made an account, it keeps working. You can suspend it in the list above.", confirm: "Remove invite", danger: true })) ? A.uninviteFromApi(email) : null} />
  );
}

export function ApiTexts({ on }: { on: boolean }) {
  return on ? (
    <Act label="Stop sending job text" okText="Job text is left out" run={async () =>
      (await askConfirm({ title: "Leave job descriptions out of the API?", body: "Every customer stops getting them right away. Titles, places, pay, dates and links stay.", confirm: "Leave text out", danger: true })) ? A.setApiTexts(false) : null} />
  ) : (
    <Act label="Send job text" okText="Job text is sent again" run={async () =>
      (await askConfirm({ title: "Send job descriptions through the API again?", confirm: "Send job text" })) ? A.setApiTexts(true) : null} />
  );
}

export function DataSales({ on }: { on: boolean }) {
  return on ? (
    <Act label="Stop selling" okText="Packs are off sale" run={async () =>
      (await askConfirm({ title: "Stop selling credits?", body: "Nobody can start a new purchase. Credits people already bought keep working.", confirm: "Stop selling", danger: true })) ? A.setDataSales(false) : null} />
  ) : (
    <Act label="Start selling" variant="secondary" okText="Packs are on sale" run={async () =>
      (await askConfirm({ title: "Sell credits for the jobs API?", body: "Everyone with an account can buy a pack right away. Check first that the API terms are on the website and that you tried a purchase yourself.", confirm: "Start selling" })) ? A.setDataSales(true) : null} />
  );
}

export function RefundPack({ id, what, credits }: { id: string; what: string; credits: string }) {
  return (
    <Act label="Refund" okText="Refunded" run={async () =>
      (await askConfirm({ title: `Refund ${what}?`, body: `Stripe returns the money, and the ${credits} credits are taken back.`, confirm: "Refund", danger: true })) ? A.refundPack(id) : null} />
  );
}

export function DataAccountActions({ id, name, suspended }: { id: string; name: string; suspended: boolean }) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Act label="Give credits" okText="Credits added" run={async () => {
        const n = await askText({ title: `Give credits to ${name}`, label: "How many? They last 12 months.", initial: "1000", confirm: "Give credits" });
        return n ? A.giveDataCredits(id, n) : null;
      }} />
      {suspended ? (
        <Act label="Lift suspension" okText="Suspension lifted" run={async () =>
          (await askConfirm({ title: `Lift the suspension on ${name}?`, body: "Its keys work again.", confirm: "Lift suspension" })) ? A.suspendDataAccount(id, null) : null} />
      ) : (
        <Act label="Suspend" variant="danger" okText="Account suspended" run={async () => {
          const reason = await askText({ title: `Suspend ${name}`, label: "Reason (kept in the audit log)", confirm: "Suspend account" });
          return reason ? A.suspendDataAccount(id, reason) : null;
        }} />
      )}
    </div>
  );
}

export function PersonActions({ id, email, banned }: { id: string; email: string; banned: boolean }) {
  return banned ? (
    <Act label="Lift suspension" okText="They can sign in again" run={async () =>
      (await askConfirm({ title: `Let ${email} sign in again?`, confirm: "Lift suspension" })) ? A.unsuspendPerson(id) : null} />
  ) : (
    <Act label="Suspend sign-in" variant="danger" okText="Sign-in suspended" run={async () => {
      const reason = await askText({ title: `Suspend ${email}`, label: "Reason (kept in the audit log)", confirm: "Suspend sign-in" });
      return reason ? A.suspendPerson(id, reason) : null;
    }} />
  );
}

export function RetryTask({ id }: { id: number }) {
  return <Act label="Retry" okText="Queued again" run={() => A.retryTask(id)} />;
}

export function ReportActions({ id }: { id: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Act label="Actioned" okText="Marked actioned" run={async () => {
        const note = await askText({ title: "What did you do?", label: "Note (kept in the audit log)", confirm: "Mark actioned" });
        return note ? A.handleReport(id, "actioned", note) : null;
      }} />
      <Act label="Dismiss" okText="Dismissed" run={async () =>
        (await askConfirm({ title: "Dismiss this report?", body: "Nothing needs to change.", confirm: "Dismiss" })) ? A.handleReport(id, "dismissed", "") : null} />
    </div>
  );
}

export function PaymentsSwitch({ on }: { on: boolean }) {
  return on ? (
    <Act label="Turn payments off" okText="Payments are off" run={async () =>
      (await askConfirm({ title: "Turn payments off?", body: "New jobs go to review without a listing credit.", confirm: "Turn off", danger: true })) ? A.setPayments(false) : null} />
  ) : (
    <Act label="Turn payments on" variant="secondary" okText="Payments are on" run={async () =>
      (await askConfirm({ title: "Turn payments on?", body: "New jobs need a listing credit to go to review.", confirm: "Turn on" })) ? A.setPayments(true) : null} />
  );
}

export function GrantCredits({ orgId, name }: { orgId: string; name: string }) {
  return (
    <Act label="Give founding credits" okText="Credits added" run={async () => {
      const n = await askText({ title: `Founding credits for ${name}`, label: "How many (1 to 20)", initial: "1", confirm: "Give credits" });
      return n ? A.grantCredits(orgId, Number(n)) : null;
    }} />
  );
}

export function RefundOrder({ id, what }: { id: string; what: string }) {
  return (
    <Act label="Refund" okText="Refunded" run={async () =>
      (await askConfirm({ title: `Refund ${what}?`, body: "Stripe returns the money. The credit is removed and the job goes back to draft.", confirm: "Refund", danger: true })) ? A.refundOrder(id) : null} />
  );
}

export function AgencyActions({ id, name, verified, suspended }: { id: string; name: string; verified: boolean; suspended: boolean }) {
  return (
    <div className="flex flex-wrap gap-3">
      {verified ? (
        <Act label="Remove Agency verified" okText="Label removed" run={async () =>
          (await askConfirm({ title: `Remove Agency verified from ${name}?`, confirm: "Remove label", danger: true })) ? A.unverifyAgency(id) : null} />
      ) : (
        <Act label="Mark Agency verified" okText="Marked Agency verified" run={async () => {
          const note = await askText({ title: `Verify ${name}`, label: "What did you check?", confirm: "Mark verified" });
          return note ? A.verifyAgency(id, note) : null;
        }} />
      )}
      {suspended ? (
        <Act label="Lift suspension" okText="Suspension lifted" run={async () =>
          (await askConfirm({ title: `Lift the suspension on ${name}?`, body: "Its clients' live jobs show on Ocelot again, unless a client was suspended on its own.", confirm: "Lift suspension" })) ? A.unsuspendAgency(id) : null} />
      ) : (
        <Act label="Suspend agency" variant="danger" okText="Agency suspended" run={async () => {
          const reason = await askText({ title: `Suspend ${name}`, label: "Reason (kept in the audit log). Every client's jobs are hidden too.", confirm: "Suspend agency" });
          return reason ? A.suspendAgency(id, reason) : null;
        }} />
      )}
    </div>
  );
}

export function GrantAgencyCredits({ agencyId, name }: { agencyId: string; name: string }) {
  return (
    <Act label="Give founding credits" okText="Credits added" run={async () => {
      const n = await askText({ title: `Founding credits for ${name}`, label: "How many (1 to 50)", initial: "5", confirm: "Give credits" });
      return n ? A.grantAgencyCredits(agencyId, Number(n)) : null;
    }} />
  );
}
