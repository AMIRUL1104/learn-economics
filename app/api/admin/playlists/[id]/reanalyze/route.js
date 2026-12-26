import { createHash, randomUUID } from "node:crypto";
import { adminRoute, db } from "@/lib/channel-api";
import { col, oid } from "@/lib/db";
import { runModels } from "@/lib/ai-classifier";
import { askAI } from "@/lib/channel-import.mjs";
import { invalidatePublicData } from "@/lib/cache";
import { applyReanalysis, draftReanalysis } from "@/lib/reanalyze.mjs";

export const maxDuration = 300;

// POST asks the AI for a new draft; PUT applies the reviewed draft.
export const POST = adminRoute(async (_, { params }) => {
  const deps = { analyze: runModels, now: () => new Date(), dailyCap: Number(process.env.AI_DAILY_CALL_CAP) || 100 };
  const ask = (prompt, parse) => askAI(db, deps, createHash("sha256").update(randomUUID()).digest("hex"), prompt, parse);
  return draftReanalysis({ col, oid }, params.id, ask);
});

export const PUT = adminRoute(async (request, { params }) => {
  const result = await applyReanalysis({ col, oid }, params.id, await request.json());
  invalidatePublicData();
  return result;
});
