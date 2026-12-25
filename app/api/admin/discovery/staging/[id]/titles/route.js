import { DISCOVERY_ENABLED, DISCOVERY_DISABLED_MESSAGE } from "@/lib/features.mjs";
import { adminRoute, db } from "@/lib/channel-api";
import { runModels } from "@/lib/ai-classifier";
import { titleStaging } from "@/lib/chapter-titles.mjs";

export const maxDuration = 300;

export const POST = adminRoute(async (request) => {
  if (!DISCOVERY_ENABLED) throw new Error(DISCOVERY_DISABLED_MESSAGE);
  const deps = { analyze: runModels, now: () => new Date(), dailyCap: Number(process.env.AI_DAILY_CALL_CAP) || 100 };
  return titleStaging(db, deps, await request.json());
});
