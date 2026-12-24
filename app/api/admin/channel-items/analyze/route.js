import { adminRoute, db } from "@/lib/channel-api";
import { queueItems } from "@/lib/channel-import.mjs";

export const POST = adminRoute(async (request) => ({ queued: await queueItems(db, (await request.json()).ids || []) }));
