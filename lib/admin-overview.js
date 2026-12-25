import { unstable_cache } from "next/cache";
import { col } from "./db";
import { buildStats } from "./admin-stats.mjs";

export const adminOverviewStats = unstable_cache(async () => {
  const classes = await col("classes");
  await classes.createIndex({ playlistId: 1, subjectId: 1 });
  const [subjects, playlists, classGroups, channels, splits] = await Promise.all([
    (await col("subjects")).find({}, { projection: { name: 1, academicYear: 1, imageUrl: 1 } }).toArray(),
    (await col("playlists")).find({}, { projection: { subjectId: 1, sourceChannelId: 1, chapterSplitKey: 1 } }).toArray(),
    classes.aggregate([
      { $sort: { playlistId: 1, subjectId: 1 } },
      { $group: { _id: { playlistId: "$playlistId", subjectId: "$subjectId" }, count: { $sum: 1 } } },
    ], { allowDiskUse: true }).toArray(),
    (await col("channels")).find({}, { projection: { channelId: 1, title: 1 } }).toArray(),
    (await col("chapterSplits")).find({}, { projection: { playlistId: 1 } }).toArray(),
  ]);
  return buildStats({ subjects, playlists, classGroups, channels, splits });
}, ["admin-overview-v2"], { revalidate: 300, tags: ["public-data"] });
