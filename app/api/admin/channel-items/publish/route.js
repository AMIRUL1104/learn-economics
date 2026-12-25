import { adminRoute, db } from "@/lib/channel-api";
import { publishItem } from "@/lib/channel-import.mjs";

export const maxDuration = 300;

export const POST = adminRoute(async (request) => {
  const results = [];
  for (const id of ((await request.json()).ids || []).slice(0, 10)) {
    try { results.push({ id, ...await publishItem(db, id) }); } catch (error) { results.push({ id, error: error.message, blockers: error.blockers || [] }); }
  }
  return { results };
}, { invalidate: true });
