import { cache } from "react";
import { col, oid } from "./db";
import { esc, withId } from "./util";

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

export async function adminPlaylists({ skip = 0, limit = 30, search = "" } = {}) {
  const query = search
    ? { $or: [{ title: { $regex: esc(search), $options: "i" } }, { description: { $regex: esc(search), $options: "i" } }] }
    : {};
  const collection = await col("playlists");
  const result = await page(collection, query, skip, limit);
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

export async function adminPlaylistOptions({ skip = 0, limit = 30 } = {}) {
  const collection = await col("playlists");
  const [rows, total] = await Promise.all([
    collection.find({}, { projection: { title: 1, subjectId: 1, teacherId: 1, ytPlaylistUrl: 1, status: 1, order: 1, createdAt: 1 } })
      .sort({ order: 1, createdAt: 1 }).skip(skip).limit(limit).toArray(),
    collection.countDocuments({}),
  ]);
  return { rows: rows.map(withId), total };
}

export async function adminClasses({ skip = 0, limit = 50, playlistId = "" } = {}) {
  const query = playlistId ? { playlistId } : {};
  return page(await col("classes"), query, skip, limit);
}

export async function adminClassLookups(selectedPlaylistId = "", classPlaylistIds = []) {
  const [teachers, subjects, playlists] = await Promise.all([
    adminEntity("teachers"),
    adminEntity("subjects"),
    adminPlaylistOptions(),
  ]);
  const playlistOptions = playlists.rows;
  const wantedIds = [...new Set([selectedPlaylistId, ...classPlaylistIds].filter(Boolean))]
    .filter((id) => !playlistOptions.some((playlist) => playlist.id === id))
    .map(oid)
    .filter(Boolean);
  if (wantedIds.length) {
    const related = await (await col("playlists")).find(
      { _id: { $in: wantedIds } },
      { projection: { title: 1, subjectId: 1, teacherId: 1, ytPlaylistUrl: 1, status: 1, order: 1, createdAt: 1 } },
    ).toArray();
    playlistOptions.push(...related.map(withId));
  }
  return {
    teachers,
    subjects,
    playlistOptions,
    playlistOptionOffset: playlists.rows.length,
    playlistOptionTotal: playlists.total,
  };
}
