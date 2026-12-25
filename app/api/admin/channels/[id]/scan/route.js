import { adminRoute, db } from "@/lib/channel-api";
import { cachedScan, importYoutube, scanChannel } from "@/lib/channel-import.mjs";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

// GET reads the cached scan from the DB; only POST calls YouTube.
export const GET = adminRoute((request, { params }) => cachedScan(db, params.id));

export const POST = adminRoute((request, { params }) => {
  if (!process.env.YOUTUBE_API_KEY) throw new Error("YOUTUBE_API_KEY is missing.");
  return scanChannel(db, importYoutube(process.env.YOUTUBE_API_KEY), params.id, { refresh: new URL(request.url).searchParams.get("refresh") === "1" });
});
