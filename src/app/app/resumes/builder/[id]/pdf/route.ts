import { NextResponse, type NextRequest } from "next/server";
import { asciiFileName, cleanResume, notReady, pdfFileName } from "@/lib/resumeBuilder";
import { resumeFonts } from "@/lib/resumeFonts";
import { resumePdf } from "@/lib/resumePdf";
import { currentUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const NOT_FOUND = 404;
const NOT_READY = 400;

// "Download PDF" in the builder: makes the PDF from the saved form and sends it straight to the person.
// Nothing is stored. Row level security keeps it to their own drafts.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await currentUser();
  if (!user) return NextResponse.redirect(new URL(`/login?next=/app/resumes/builder/${id}`, req.url));
  const { data: build } = await supabase.from("resume_builds").select("name, template, data").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!build) return new NextResponse("Not found", { status: NOT_FOUND });
  const data = cleanResume(build.data);
  const why = notReady(data);
  if (why) return new NextResponse(why, { status: NOT_READY });
  const made = await resumePdf(data, build.template === "modern" ? "modern" : "classic", await resumeFonts());
  const name = pdfFileName(build.name);
  return new NextResponse(Buffer.from(made.bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${req.nextUrl.searchParams.has("view") ? "inline" : "attachment"}; filename="${asciiFileName(name)}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "Cache-Control": "no-store",
    },
  });
}
