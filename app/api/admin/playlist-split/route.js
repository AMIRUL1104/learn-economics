import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { col, oid } from "@/lib/db";
import { invalidatePublicData } from "@/lib/cache";

export async function POST(req) {
  if (!isAdmin()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const { title, teacherId = "", subjectId = "", classIds = [] } = await req.json();
    if (!title?.trim()) throw new Error("Playlist title is required");
    if (!Array.isArray(classIds) || !classIds.length) throw new Error("Select at least one class");
    if (!subjectId) throw new Error("The selected classes must belong to a subject");

    const playlists = await col("playlists");
    const r = await playlists.insertOne({
      title: title.trim(),
      subjectId,
      teacherId: teacherId || "",
      lang: "বাংলা",
      ytPlaylistUrl: "",
      description: "",
      order: 0,
      status: "published",
      createdAt: new Date(),
      source: "chapter-split",
    });
    const ids = classIds.map(oid).filter(Boolean);
    if (ids.length) {
      await (await col("classes")).updateMany(
        { _id: { $in: ids } },
        { $set: { playlistId: String(r.insertedId) } }
      );
    }
    invalidatePublicData();
    return NextResponse.json({ id: String(r.insertedId), moved: ids.length });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}
