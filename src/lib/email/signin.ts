// The emails the sign-in server (GoTrue) asks for: codes, new accounts, new passwords and email changes. It calls
// /api/email/signin with what to send (its Send Email hook), and this fills the templates in public/email-templates and
// sends them through Claritia, our own email service. These don't wait in jobs_queue: someone is looking for the code.
import { createHmac, timingSafeEqual } from "node:crypto";

type HookPayload = {
  user: { email: string; new_email?: string };
  email_data: { email_action_type: string; token?: string; token_hash?: string; token_new?: string; token_hash_new?: string; redirect_to?: string };
};
export type TemplateName = "magic_link" | "confirm_signup" | "recovery" | "email_change";
export type SigninMail = { to: string; subject: string; html: string; text: string };
export type HookDeps = {
  /** SEND_EMAIL_HOOK_SECRET, v1,whsec_<base64>. The sign-in server has the same one. */
  secret: string;
  claritiaKey: string;
  claritiaUrl?: string;
  supabaseUrl: string;
  siteUrl: string;
  template: (name: TemplateName) => Promise<string>;
  fetchImpl?: typeof fetch;
  nowSeconds?: number;
};

const CLOCK_SECONDS = 300;
// The sign-in server gives up after 5 seconds, so one quick try is all there's time for. People can ask for a new code.
const TIMEOUT_MS = 4_000;

const SUBJECT: Record<TemplateName, string> = {
  magic_link: "Your Ocelot code",
  confirm_signup: "Your Ocelot code",
  recovery: "Set a new Ocelot password",
  email_change: "Confirm your new email",
};
const KIND: Record<string, TemplateName> = { magiclink: "magic_link", signup: "confirm_signup", recovery: "recovery", email_change: "email_change" };

// Standard Webhooks (standardwebhooks.com): HMAC-SHA256 of "id.time.body", made within five minutes.
export function signedByAuth(headers: Headers, body: string, secret: string, nowSeconds = Date.now() / 1000): boolean {
  const key = secret.replace(/^v1,/, "").replace(/^whsec_/, "");
  const [id, t, sigs] = ["webhook-id", "webhook-timestamp", "webhook-signature"].map((h) => headers.get(h));
  if (!key || !id || !t || !sigs || !/^\d+$/.test(t) || Math.abs(nowSeconds - Number(t)) > CLOCK_SECONDS) return false;
  const want = createHmac("sha256", Buffer.from(key, "base64")).update(`${id}.${t}.${body}`).digest();
  return sigs.split(" ").some((part) => {
    const got = Buffer.from(/^v1,(.+)$/.exec(part)?.[1] ?? "", "base64");
    return got.length === want.length && timingSafeEqual(got, want);
  });
}

type Fill = { Token: string; ConfirmationURL: string; Email: string; NewEmail: string };
const ENTITY: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ENTITY[c]);

// A template with its {{ .Name }} places filled, safe for HTML.
export const fill = (html: string, values: Fill) => html.replace(/\{\{\s*\.(\w+)\s*\}\}/g, (_, k: string) => esc(values[k as keyof Fill] ?? ""));

const IGNORE = "If you didn't ask for this, you can ignore this email.";
const plain = (name: TemplateName, v: Fill) =>
  ({
    magic_link: ["Log in to Ocelot", `Your code: ${v.Token}`, "Enter it on the login page. It works for 1 hour. Or open Ocelot on this device:", v.ConfirmationURL, IGNORE],
    confirm_signup: ["Welcome to Ocelot", `Your code: ${v.Token}`, "Enter it on the login page to finish signing up. It works for 1 hour. Or open Ocelot on this device:", v.ConfirmationURL, IGNORE],
    recovery: ["Set a new password", "Open this link to choose a new password for Ocelot. It works for 1 hour.", v.ConfirmationURL, `${IGNORE} Your password stays the same.`],
    email_change: ["Confirm your new email", `Open this link to use ${v.NewEmail} for Ocelot. We sent the same link to your current address; open both to finish.`, v.ConfirmationURL, IGNORE],
  })[name].join("\n\n");

// What one call sends: usually one email, two when both addresses confirm a change.
export async function signinMails(p: HookPayload, d: Pick<HookDeps, "supabaseUrl" | "siteUrl" | "template">): Promise<SigninMail[]> {
  const { user, email_data: e } = p;
  const name = KIND[e.email_action_type];
  if (!name) return [];
  const html = await d.template(name);
  const make = (to: string, token = "", hash = ""): SigninMail => {
    const q = new URLSearchParams({ token: hash, type: e.email_action_type, redirect_to: e.redirect_to || d.siteUrl });
    const values: Fill = { Token: token, ConfirmationURL: `${d.supabaseUrl}/auth/v1/verify?${q}`, Email: user.email, NewEmail: user.new_email ?? "" };
    return { to, subject: SUBJECT[name], html: fill(html, values), text: plain(name, values) };
  };
  if (name !== "email_change") return [make(user.email, e.token, e.token_hash)];
  // The sign-in server's names are the other way round here: the _new pair is for the address the account has now.
  return [
    ...(e.token_hash_new ? [make(user.email, e.token_new, e.token_hash_new)] : []),
    ...(user.new_email && e.token_hash ? [make(user.new_email, e.token, e.token_hash)] : []),
  ];
}

export type HookAnswer = { status: number; body: Record<string, unknown> };
const no = (status: number, message: string): HookAnswer => ({ status, body: { error: { http_code: status, message } } });

export async function handleSigninHook(headers: Headers, body: string, d: HookDeps): Promise<HookAnswer> {
  if (!signedByAuth(headers, body, d.secret, d.nowSeconds)) return no(401, "Bad or missing signature");
  let p: HookPayload;
  try {
    p = JSON.parse(body) as HookPayload;
  } catch {
    return no(400, "Bad body");
  }
  if (typeof p?.user?.email !== "string" || !p.user.email || typeof p.email_data?.email_action_type !== "string") return no(400, "Bad body");
  const mails = await signinMails(p, d);
  if (!mails.length) console.error(`Sign-in email: nothing to send for "${p.email_data.email_action_type}"`);
  for (const [i, mail] of mails.entries()) {
    let problem = "";
    try {
      const res = await (d.fetchImpl ?? fetch)(`${d.claritiaUrl || "https://app.tryclaritia.com"}/api/v1/emails/send`, {
        method: "POST",
        headers: { Authorization: `Bearer ${d.claritiaKey}`, "Content-Type": "application/json" },
        // retry_unclear: a code that comes twice is better than one that never does.
        body: JSON.stringify({ email: "signin", from_name: "Ocelot", ...mail, retry_unclear: true, idempotency_key: `signin:${headers.get("webhook-id")}:${i}` }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) problem = `Claritia answered ${res.status} ${(await res.text()).slice(0, 300)}`;
    } catch (err) {
      problem = err instanceof Error ? err.message : String(err);
    }
    if (problem) {
      console.error("Sign-in email not sent:", problem);
      return no(500, "The email couldn't be sent. Try again.");
    }
  }
  return { status: 200, body: {} };
}
