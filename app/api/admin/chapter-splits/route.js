import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { col, oid } from "@/lib/db";
import { publicSplit } from "@/lib/chapter-split.mjs";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isAdmin()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const rows = await (await col("chapterSplits")).find({ status: { $in: ["pending", "publishing"] } }).toArray();
  const playlists = await (await col("playlists")).find(
    { _id: { $in: rows.map((row) => oid(row.playlistId)).filter(Boolean) } },
    { projection: { title: 1 } },
  ).toArray();
  const titles = new Map(playlists.map((playlist) => [String(playlist._id), playlist.title]));
  return NextResponse.json(rows.filter((row) => titles.has(row.playlistId)).map((row) => publicSplit(row, titles.get(row.playlistId))));
}
