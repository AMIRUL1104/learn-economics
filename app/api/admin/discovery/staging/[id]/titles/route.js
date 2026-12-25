import { adminRoute, db } from "@/lib/channel-api";
import { runModels } from "@/lib/ai-classifier";
import { titleStaging } from "@/lib/chapter-titles.mjs";

export const maxDuration = 300;

export const POST = adminRoute(async (request) => {
  const deps = { analyze: runModels, now: () => new Date(), dailyCap: Number(process.env.AI_DAILY_CALL_CAP) || 100 };
  return titleStaging(db, deps, await request.json());
});
