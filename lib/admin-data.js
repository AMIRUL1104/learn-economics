import { cache } from "react";
import { col } from "./db";
import { withId } from "./util";
import { readFilters, selectPlaylists } from "./playlist-admin.mjs";

const page = async (collection, query, skip, limit) => {
  const [rows, total] = await Promise.all([
    collection.find(query).sort({ order: 1, createdAt: 1 }).skip(skip).limit(limit).toArray(),
    collection.countDocuments(query),
  ]);
  return { rows: rows.map(withId), total };
};

export const adminCounts = cache(async () => {
  const names = ["classes", "playlists", "teachers", "subjects"];
  const counts = await Promise.all(names.map(async (name) => [name, await (await col(name)).countDocuments({})]));
  counts.push(["pendingNotes", await (await col("noteSubmissions")).countDocuments({ status: "pending" })]);
  counts.push(["pendingDiscovery", await (await col("stagingPlaylists")).countDocuments({ status: "pending" })]);
  return Object.fromEntries(counts);
});

export async function adminEntity(entity) {
  return (await (await col(entity)).find({}).sort({ order: 1, createdAt: 1 }).toArray()).map(withId);
}

export async function adminPlaylists({ skip = 0, limit = 30, ...params } = {}) {
  const [all, subjects, grouped] = await Promise.all([
    (await col("playlists")).find({}).toArray(),
    (await col("subjects")).find({}, { projection: { academicYear: 1 } }).toArray(),
    (await col("classes")).aggregate([{ $group: { _id: "$playlistId", count: { $sum: 1 } } }]).toArray(),
  ]);
  const counts = new Map(grouped.map((item) => [String(item._id), item.count]));
  const matched = selectPlaylists(all, counts, subjects, readFilters(params));
  const result = {
    total: matched.length,
    rows: matched.slice(skip, skip + limit).map((row) => ({ ...withId(row), videoCount: counts.get(String(row._id)) || 0 })),
  };
  const ids = result.rows.map((row) => row.id);
  const firstClasses = ids.length
    ? await (await col("classes")).aggregate([
      { $match: { playlistId: { $in: ids } } },
      { $sort: { playlistId: 1, order: 1, createdAt: 1 } },
      { $group: { _id: "$playlistId", item: { $first: "$$ROOT" } } },
    ]).toArray()
    : [];
  const firstClassByPlaylist = new Map(firstClasses.map(({ _id, item }) => [String(_id), withId(item)]));
  return {
    rows: result.rows.map((row) => ({ ...row, firstClass: firstClassByPlaylist.get(row.id) || null })),
    total: result.total,
  };
}

export async function adminPlaylistOptions() {
  const rows = await (await col("playlists"))
    .find({}, { projection: { title: 1, subjectId: 1, teacherId: 1, lang: 1, ytPlaylistUrl: 1, status: 1 } })
    .sort({ title: 1 }).toArray();
  return rows.map(withId);
}

export async function adminClasses({ skip = 0, limit = 50, playlistId = "" } = {}) {
  const query = playlistId ? { playlistId } : {};
  return page(await col("classes"), query, skip, limit);
}

export async function adminClassLookups() {
  const [teachers, subjects, playlistOptions] = await Promise.all([
    adminEntity("teachers"),
    adminEntity("subjects"),
    adminPlaylistOptions(),
  ]);
  return { teachers, subjects, playlistOptions };
}
