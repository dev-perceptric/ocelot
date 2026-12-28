import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { handleSigninHook } from "@/lib/email/signin";
import { SITE_URL, SUPABASE_URL } from "@/lib/env";

export const dynamic = "force-dynamic";

// The sign-in server calls this for every code, new password and email change, signed with SEND_EMAIL_HOOK_SECRET.
// deploy/emails.sh turns it on in sb-ocelot.
export async function POST(request: Request) {
  const { status, body } = await handleSigninHook(request.headers, await request.text(), {
    secret: process.env.SEND_EMAIL_HOOK_SECRET ?? "",
    claritiaKey: process.env.CLARITIA_API_KEY ?? "",
    claritiaUrl: process.env.CLARITIA_URL,
    supabaseUrl: SUPABASE_URL,
    siteUrl: SITE_URL,
    template: (name) => readFile(join(process.cwd(), "public", "email-templates", `${name}.html`), "utf8"),
  });
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
