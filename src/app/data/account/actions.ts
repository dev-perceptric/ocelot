"use server";

import { revalidatePath } from "next/cache";
import { agreedTo } from "@/lib/apiTerms";
import { say } from "@/lib/dbMessage";
import { createClient } from "@/lib/supabase/server";

// Every rule is checked in the database: one account a person, a confirmed email and five keys in 068_data_accounts.sql,
// and agreeing to the terms in 072_api_launch.sql.
type Result = { ok: boolean; message?: string };
export type AccountState = { error?: string };

export async function createAccount(_: AccountState, form: FormData): Promise<AccountState> {
  const { error } = await (await createClient()).rpc("create_data_account", { p_name: String(form.get("name") ?? ""), p_terms: agreedTo(form) });
  if (error) return { error: say(error, "That didn't work. Try again.") };
  revalidatePath("/data/account");
  return {};
}

// For accounts made before there were terms.
export async function agreeToTerms(_: AccountState, form: FormData): Promise<AccountState> {
  const { error } = await (await createClient()).rpc("agree_data_terms", { p_terms: agreedTo(form) ?? "" });
  if (error) return { error: say(error, "That didn't work. Try again.") };
  revalidatePath("/data/account");
  return {};
}

export async function renameAccount(id: string, name: string): Promise<Result> {
  const clean = name.trim().slice(0, 120).trim();
  if (!clean) return { ok: false, message: "Add a name for your account." };
  const { data, error } = await (await createClient()).from("data_accounts").update({ name: clean }).eq("id", id).select("id");
  revalidatePath("/data/account");
  return { ok: !error && Boolean(data?.length), message: "That didn't work. Try again." };
}

// The key goes back to the person's browser once. It isn't saved or logged here.
export async function createKey(name: string): Promise<{ key?: string; error?: string }> {
  const { data, error } = await (await createClient()).rpc("create_data_key", { p_name: name });
  if (error || !data) return { error: say(error, "That didn't work. Try again.") };
  revalidatePath("/data/account");
  return { key: data };
}

export async function revokeKey(id: string): Promise<Result> {
  const { error } = await (await createClient()).rpc("revoke_data_key", { p_key: id });
  revalidatePath("/data/account");
  return { ok: !error, message: say(error, "That didn't work. Try again.") };
}
