import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { col, oid } from "@/lib/db";
import { playlistIdFrom, playlistVideos, playlistVideoUpserts } from "@/lib/youtube.mjs";
import { invalidatePublicData } from "@/lib/cache";

export const maxDuration = 300;

let importIndexPromise;

async function ensureImportIndex(collection) {
  if (!importIndexPromise) {
    importIndexPromise = collection.createIndex(
      { playlistId: 1, ytId: 1 },
      {
        unique: true,
        partialFilterExpression: { source: "youtube-playlist-import" },
        name: "manual_playlist_import_unique",
      },
    ).catch((error) => {
      importIndexPromise = undefined;
      throw error;
    });
  }
  return importIndexPromise;
}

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
    await ensureImportIndex(c);
    const allVideos = body.all === true;
    const selected = allVideos ? vids : vids.slice(offset, offset + limit);
    const now = Date.now();
    let added = 0;
    if (selected.length) {
      const operations = playlistVideoUpserts(playlistId, selected, now);
      for (let index = 0; index < operations.length; index += 500) {
        const result = await c.bulkWrite(operations.slice(index, index + 500), { ordered: false });
        added += result.upsertedCount || 0;
      }
      invalidatePublicData();
    }
    const nextOffset = allVideos ? vids.length : offset + limit;
    return NextResponse.json({
      added,
      total: vids.length,
      offset: nextOffset,
      hasMore: !allVideos && nextOffset < vids.length,
    });
  } catch (e) { return NextResponse.json({ error: e.message }, { status: 400 }); }
}
