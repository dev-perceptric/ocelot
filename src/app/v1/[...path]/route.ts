import { answer } from "@/lib/dataApi/server";

// api.joinocelot.com/v1/... Every method comes here, so a wrong one gets the same plain JSON answer as any other mistake.
export const dynamic = "force-dynamic";

const handle = async (req: Request, { params }: { params: Promise<{ path: string[] }> }) => answer(req, (await params).path);
export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE, handle as OPTIONS, handle as HEAD };
