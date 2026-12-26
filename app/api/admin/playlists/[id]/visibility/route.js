import { adminRoute } from "@/lib/channel-api";
import { col, oid } from "@/lib/db";
import { invalidatePublicData } from "@/lib/cache";

// Hide or show a playlist on the public site. Nothing is deleted.
export const PUT = adminRoute(async (request, { params }) => {
  const { hidden } = await request.json();
  const result = await (await col("playlists")).updateOne({ _id: oid(params.id) }, { $set: { status: hidden ? "draft" : "published" } });
  if (!result.matchedCount) throw new Error("This playlist no longer exists.");
  invalidatePublicData();
  return { ok: true };
});
