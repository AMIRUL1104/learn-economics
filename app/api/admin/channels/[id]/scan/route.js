import { adminRoute, db } from "@/lib/channel-api";
import { importYoutube, scanChannel } from "@/lib/channel-import.mjs";

export const maxDuration = 300;

export const POST = adminRoute((request, { params }) => {
  if (!process.env.YOUTUBE_API_KEY) throw new Error("YOUTUBE_API_KEY is missing.");
  return scanChannel(db, importYoutube(process.env.YOUTUBE_API_KEY), params.id);
});
