import { isAdmin } from "@/lib/auth";
import { authenticatedPdfUrl } from "@/lib/cloudinary";
import { oid } from "@/lib/db";
import { noteSubmissions } from "@/lib/note-submissions";
import { proxyPdf } from "@/lib/pdf-delivery";

export async function GET(request, { params }) {
  const id = oid(params.id);
  if (!id) return new Response("Not found", { status: 404 });

  const note = await (await noteSubmissions()).findOne({ _id: id });
  if (!note || (note.status !== "approved" && !(note.status === "pending" && isAdmin()))) {
    return new Response("Not found", { status: 404 });
  }
  if (note.resourceType !== "image" || note.format !== "pdf") {
    return new Response("Not found", { status: 404 });
  }

  const sourceUrl = authenticatedPdfUrl({
    publicId: note.publicId,
    version: note.version,
    format: note.format,
  });
  return proxyPdf(request, sourceUrl, note.fileName);
}

export const runtime = "nodejs";
