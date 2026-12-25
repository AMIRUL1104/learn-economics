import { adminRoute, db } from "@/lib/channel-api";
import { runChannelSeed, youtubeLookup } from "@/lib/channels.mjs";
import { validateChannelJson } from "@/lib/channel-ui.mjs";

export const maxDuration = 120;

export const POST = adminRoute(async (request) => {
  if (!process.env.YOUTUBE_API_KEY) throw new Error("YOUTUBE_API_KEY is missing.");
  const channels = await db.col("channels");
  const existing = await channels.find({}).toArray();
  const { rows, errors } = validateChannelJson((await request.json()).json || "", existing);
  if (errors.length || !rows.length) throw new Error(errors.join(" ") || "Paste at least one channel.");
  return runChannelSeed({
    channelIds: async () => existing.map((c) => c.channelId),
    teacherIds: async () => (await (await db.col("teachers")).find({}).toArray()).map((t) => String(t._id)),
    ensureIndex: () => channels.createIndex({ channelId: 1 }, { unique: true }),
    insertIfMissing: async (doc) => (await channels.updateOne({ channelId: doc.channelId }, { $setOnInsert: doc }, { upsert: true })).upsertedCount,
  }, youtubeLookup(process.env.YOUTUBE_API_KEY), rows, { apply: true });
}, { invalidate: true });
