// What the API costs (docs/m16-jobs-api.md), in US dollars. Safe to use on any screen. A job is 1 credit, and a company
// with its tools, topics and signals is 3 (api_take_companies in 071_company_data.sql).
import { dollars } from "./packages.ts";

export const COMPANY_CREDITS = 3;
export const FREE_JOBS = 250; // every month, the same number as in 068_data_accounts.sql
export const REPEAT_DAYS = 90; // the same job is free again for this long
export const PACK_MONTHS = 12;

export type DataPack = { credits: number; cents: number };
export const DATA_PACKS: DataPack[] = [
  { credits: 2_000, cents: 1900 },
  { credits: 10_000, cents: 5900 },
  { credits: 50_000, cents: 13900 },
  { credits: 200_000, cents: 34900 },
];
// The pack someone picked, or null. The browser sends only the number of credits, so the price is always this list's.
export const packOf = (credits: unknown): DataPack | null => DATA_PACKS.find((p) => String(p.credits) === credits) ?? null;
// What the unused part of a pack cost, in cents. begin_data_refund (072_api_launch.sql) works it out the same way.
export const unusedValue = (cents: number, credits: number, unused: number) => Math.round((cents * unused) / credits);
export const perThousand = (p: DataPack) => dollars(Math.round((p.cents / p.credits) * 1000));

// Where the "get a key" buttons go. Someone already logged in is taken straight to their API account.
export const API_START = "/signup?next=/data/account";
