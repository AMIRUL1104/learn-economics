import { adminRoute, db } from "@/lib/channel-api";
import { patchItem } from "@/lib/channel-import.mjs";

export const PATCH = adminRoute(async (request, { params }) => { await patchItem(db, params.id, await request.json()); });
