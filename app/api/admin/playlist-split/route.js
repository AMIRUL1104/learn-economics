import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { col, oid } from "@/lib/db";
import { invalidatePublicData } from "@/lib/cache";
import { appendClasses } from "@/lib/playlist-admin.mjs";

export async function POST(req) {
  if (!isAdmin()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const { title, teacherId = "", subjectId = "", classIds = [] } = await req.json();
    if (!title?.trim()) throw new Error("Playlist title is required");
    if (!Array.isArray(classIds) || !classIds.length) throw new Error("Select at least one class");
    if (!subjectId) throw new Error("The selected classes must belong to a subject");

    const playlists = await col("playlists");
    const first = oid(classIds[0]) && await (await col("classes")).findOne({ _id: oid(classIds[0]) });
    const origin = first && oid(first.playlistId) && await playlists.findOne({ _id: oid(first.playlistId) });
    const r = await playlists.insertOne({
      title: title.trim(),
      subjectId,
      teacherId: teacherId || "",
      lang: origin?.lang || "বাংলা",
      ytPlaylistUrl: "",
      description: "",
      order: 0,
      status: "published",
      createdAt: new Date(),
      source: "chapter-split",
    });
    let result;
    try {
      result = await appendClasses({ col, oid }, String(r.insertedId), classIds);
    } catch (error) {
      await playlists.deleteOne({ _id: r.insertedId });
      throw error;
    }
    invalidatePublicData();
    return NextResponse.json({ id: String(r.insertedId), moved: result.moved });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}
