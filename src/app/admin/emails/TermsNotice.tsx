"use client";

import { useTransition } from "react";
import { askConfirm } from "@/components/Dialog";
import { toast } from "@/components/Toast";
import { Button } from "@/components/ui";
import { sendTermsNotice } from "./actions";

export function TermsNotice({ people, days }: { people: number; days: number }) {
  const [pending, start] = useTransition();
  const who = `${people.toLocaleString("en-US")} ${people === 1 ? "person" : "people"}`;
  return (
    <Button disabled={pending} aria-busy={pending} onClick={() => start(async () => {
      if (!(await askConfirm({ title: `Email ${who}?`, body: `Everyone with an account gets the notice about the Terms. ${days > 1 ? `It goes out over ${days} days. ` : ""}You can't take it back once it's sent.`, confirm: "Send the notice" }))) return;
      toast((await sendTermsNotice()).message);
    })}>
      {pending ? "Queuing" : "Send the notice"}
    </Button>
  );
}
