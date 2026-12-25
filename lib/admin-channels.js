import { col } from "./db";
import { channelCards } from "./channels.mjs";

export async function adminChannels() {
  const [channels, teachers, grouped] = await Promise.all([
    (await col("channels")).find({}).toArray(),
    (await col("teachers")).find({}, { projection: { name: 1 } }).toArray(),
    (await col("playlists")).aggregate([
      { $match: { sourceChannelId: { $type: "string" }, ytListId: { $type: "string" } } },
      { $group: { _id: "$sourceChannelId", count: { $sum: 1 } } },
    ]).toArray(),
  ]);
  return channelCards(channels, teachers, new Map(grouped.map((item) => [item._id, item.count])));
}
