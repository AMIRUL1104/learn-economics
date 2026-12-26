import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { col, oid } from "@/lib/db";
import { has, prepare } from "@/lib/schema";
import { invalidatePublicData } from "@/lib/cache";
import { updatePlaylist } from "@/lib/playlist-dedup.mjs";
import { removeUnusedAsset } from "@/lib/asset-store";
import { followSubjectChange } from "@/lib/playlist-admin.mjs";
const err = (m, s = 400) => NextResponse.json({ error: m }, { status: s });

export async function PUT(req, { params }) {
  if (!isAdmin()) return err("Unauthorized", 401);
  const _id = oid(params.id);
  if (!has(params.entity) || !_id) return err("?", 404);
  try {
    const doc = prepare(params.entity, await req.json());
    const c = await col(params.entity);
    if (params.entity === "subjects" && (await c.findOne({ slug: doc.slug, _id: { $ne: _id } }))) throw new Error("This slug already exists");
    if (params.entity === "teachers") {
      const current = await c.findOne({ _id });
      if (current?.profileStatus === "placeholder") {
        const remaining = (current.missingFields || []).filter((field) => !doc[field]);
        doc.missingFields = remaining;
        doc.profileStatus = remaining.length ? "placeholder" : "complete";
      }
    }
    const previous = params.entity === "subjects" ? (await c.findOne({ _id }))?.imageUrl : "";
    if (params.entity === "playlists") {
      const before = (await c.findOne({ _id }))?.subjectId;
      await updatePlaylist(c, _id, doc);
      await followSubjectChange({ col }, params.id, before, doc.subjectId);
    }
    else await c.updateOne({ _id }, { $set: doc });
    invalidatePublicData();
    // Only after the DB write succeeded, so a failed save never loses the current image.
    const warning = previous && previous !== doc.imageUrl ? await removeUnusedAsset(previous) : "";
    return NextResponse.json({ ok: true, warning });
  } catch (e) { return e.duplicate ? NextResponse.json({ error: e.message, duplicate: e.duplicate }, { status: 409 }) : err(e.message); }
}
export async function DELETE(_, { params }) {
  if (!isAdmin()) return err("Unauthorized", 401);
  const _id = oid(params.id), id = params.id;
  if (!has(params.entity) || !_id) return err("?", 404);
  if (params.entity === "subjects") {
    const pls = (await (await col("playlists")).find({ subjectId: id }).toArray()).map((p) => String(p._id));
    await (await col("classes")).deleteMany({ playlistId: { $in: pls } });
    await (await col("playlists")).deleteMany({ subjectId: id });
    await (await col("chapterSplits")).deleteMany({ subjectId: id });
    await (await col("playlists")).updateMany({ relatedSubjectIds: id }, { $pull: { relatedSubjectIds: id } });
  }
  if (params.entity === "playlists") await (await col("classes")).deleteMany({ playlistId: id });
  if (params.entity === "playlists") await (await col("chapterSplits")).deleteMany({ playlistId: id });
  const image = params.entity === "subjects" ? (await (await col("subjects")).findOne({ _id }))?.imageUrl : "";
  await (await col(params.entity)).deleteOne({ _id });
  invalidatePublicData();
  const warning = image ? await removeUnusedAsset(image) : "";
  return NextResponse.json({ ok: true, warning });
}
