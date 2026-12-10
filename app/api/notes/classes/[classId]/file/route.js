import { isCloudUrl } from "@/lib/cloudinary";
import { col, oid } from "@/lib/db";
import { proxyPdf } from "@/lib/pdf-delivery";

export async function GET(request, { params }) {
  const classObjectId = oid(params.classId);
  if (!classObjectId) return new Response("Not found", { status: 404 });

  const item = await (await col("classes")).findOne({
    _id: classObjectId,
    status: { $ne: "draft" },
  });
  if (!item || !isCloudUrl(item.notePdfUrl)) return new Response("Not found", { status: 404 });

  const playlist = await (await col("playlists")).findOne({
    _id: oid(item.playlistId),
    status: { $ne: "draft" },
  });
  if (!playlist) return new Response("Not found", { status: 404 });

  return proxyPdf(request, item.notePdfUrl, `${item.title || "class"}-note.pdf`);
}

export const runtime = "nodejs";
