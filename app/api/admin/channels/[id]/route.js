import { adminRoute, db } from "@/lib/channel-api";
import { deleteChannel } from "@/lib/channel-import.mjs";

export const DELETE = adminRoute((request, { params }) => deleteChannel(db, params.id));
