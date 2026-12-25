import { adminRoute, db } from "@/lib/channel-api";
import { runModels } from "@/lib/ai-classifier";
import { titleImportItem } from "@/lib/chapter-titles.mjs";

export const maxDuration = 300;

export const POST = adminRoute(async (request, { params }) => {
  const deps = { analyze: runModels, now: () => new Date(), dailyCap: Number(process.env.AI_DAILY_CALL_CAP) || 100 };
  return titleImportItem(db, deps, params.id);
});
