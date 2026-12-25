import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { col, oid } from "@/lib/db";
import { playlistIdFrom, playlistVideos, playlistVideoUpserts } from "@/lib/youtube.mjs";
import { invalidatePublicData } from "@/lib/cache";
import { runModels } from "@/lib/ai-classifier";
import { checkChapters } from "@/lib/chapter-split.mjs";
import { excludeMoved } from "@/lib/playlist-admin.mjs";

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
    const pl = await (await col("playlists")).findOne({ _id: oid(playlistId) });
    const yid = playlistIdFrom(pl?.ytPlaylistUrl);
    if (!yid) throw new Error("This playlist does not have a valid YouTube playlist URL");
    const fetched = await playlistVideos(yid), c = await col("classes");
    const moved = await c.find({ movedFrom: playlistId }, { projection: { ytId: 1 } }).toArray();
    const rejected = await (await col("rejectedVideoIds")).find({ videoId: { $in: fetched.map((v) => v.ytId) } }).toArray();
    const vids = excludeMoved(fetched, [...moved, ...[...(pl.skippedYtIds || []), ...rejected.map((r) => r.videoId)].map((ytId) => ({ ytId }))]);
    await ensureImportIndex(c);
    const gate = await checkChapters({ col, oid, analyze: runModels }, pl, yid, vids, { skip: body.skipAnalysis === true, publishStatus: body.publishStatus });
    if (gate.needsApproval || gate.alreadySplit) {
      return NextResponse.json({ ...gate, added: 0, total: vids.length });
    }
    const now = Date.now();
    let added = 0;
    if (vids.length) {
      const operations = playlistVideoUpserts(playlistId, vids, now);
      for (let index = 0; index < operations.length; index += 500) {
        const result = await c.bulkWrite(operations.slice(index, index + 500), { ordered: false });
        added += result.upsertedCount || 0;
      }
      invalidatePublicData();
    }
    // New playlists are held as drafts until the chapter check passes.
    if (["published", "draft"].includes(body.publishStatus)) {
      await (await col("playlists")).updateOne({ _id: pl._id }, { $set: { status: body.publishStatus } });
      invalidatePublicData();
    }
    return NextResponse.json({ added, total: vids.length });
  } catch (e) { return NextResponse.json({ error: e.message }, { status: 400 }); }
}
