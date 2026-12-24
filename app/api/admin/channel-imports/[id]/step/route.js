import { adminRoute, db } from "@/lib/channel-api";
import { runModels } from "@/lib/ai-classifier";
import { importYoutube, stepImport } from "@/lib/channel-import.mjs";

export const maxDuration = 300;

export const POST = adminRoute((request, { params }) => stepImport(db, {
  youtube: importYoutube(process.env.YOUTUBE_API_KEY),
  analyze: runModels,
  now: () => new Date(),
  dailyCap: Number(process.env.AI_DAILY_CALL_CAP) || 100,
}, params.id));
