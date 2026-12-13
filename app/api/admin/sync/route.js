import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { col, oid } from "@/lib/db";
import { playlistIdFrom, playlistVideos } from "@/lib/youtube";
import { invalidatePublicData } from "@/lib/cache";

export const maxDuration = 300;

export async function POST(req) {
  if (!isAdmin()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await req.json();
    const { playlistId } = body;
    const offset = Math.max(0, Number(body.offset) || 0);
    const limit = Math.min(50, Math.max(1, Number(body.limit) || 50));
    const pl = await (await col("playlists")).findOne({ _id: oid(playlistId) });
    const yid = playlistIdFrom(pl?.ytPlaylistUrl);
    if (!yid) throw new Error("This playlist does not have a valid YouTube playlist URL");
    const vids = await playlistVideos(yid), c = await col("classes");
    const have = new Set((await c.find({ playlistId }).toArray()).map((x) => x.ytId));
    const fresh = vids.slice(offset, offset + limit).filter((v) => !have.has(v.ytId)), now = Date.now();
    if (fresh.length) {
      await c.insertMany(fresh.map((v, i) => ({ title: v.title, playlistId, ytId: v.ytId, description: "", tags: "", notePdfUrl: "", infographicUrls: [], order: v.position + 1, views: v.views, duration: v.duration, statsAt: now, status: "published", createdAt: new Date(now + i) })));
      invalidatePublicData();
    }
    return NextResponse.json({ added: fresh.length, total: vids.length, offset: offset + limit, hasMore: offset + limit < vids.length });
  } catch (e) { return NextResponse.json({ error: e.message }, { status: 400 }); }
}
