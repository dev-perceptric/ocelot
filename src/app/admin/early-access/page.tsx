import { Empty, Pagination, Table, Tag, Td, Th } from "@/components/ui";
import { requireAdmin } from "@/lib/admin";
import { labelOfUse as labelOf } from "@/lib/earlyAccess";
import { createAdmin } from "@/lib/supabase/server";
import { when } from "../format";

export const dynamic = "force-dynamic";
const SIZE = 100;

// People who asked for the hiring data, newest first (docs/m13-data-homepage.md).
export default async function EarlyAccessList({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireAdmin();
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const { data: rows, count, error } = await createAdmin().from("early_access").select("*", { count: "exact" })
    .order("created_at", { ascending: false }).range((page - 1) * SIZE, page * SIZE - 1);
  if (error) throw error;
  return (
    <>
      <h1 className="text-title font-bold">Early access</h1>
      <p className="mt-2 text-body text-muted">People who asked for the hiring data. {count ?? 0} so far.</p>
      <div className="mt-6">
        {rows?.length ? (
          <Table label="Early access">
            <thead><tr><Th>Email</Th><Th>Company</Th><Th>Would use</Th><Th>Looking for</Th><Th>When</Th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <Td className="font-bold">{r.email}</Td>
                  <Td>{r.company ?? <span className="text-muted">Not given</span>}</Td>
                  <Td><span className="flex flex-wrap gap-1">{r.uses.map((u) => <Tag key={u}>{labelOf(u)}</Tag>)}</span></Td>
                  <Td><p className="max-w-[360px] break-words text-meta">{r.note}</p></Td>
                  <Td className="whitespace-nowrap text-meta">{when(r.created_at)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : <Empty title="Nobody has asked yet" line="When someone fills in the form at joinocelot.com/early-access, they'll show up here." />}
      </div>
      <Pagination page={page} hasNext={(count ?? 0) > page * SIZE} href={(n) => `/admin/early-access?page=${n}`} />
    </>
  );
}
