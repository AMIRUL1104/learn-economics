import { playlistIdFrom } from "./youtube.mjs";

export class DuplicatePlaylistError extends Error {
  constructor(existing) {
    super(`Already added as ${existing.title || "Untitled playlist"}`);
    const id = String(existing._id);
    this.duplicate = { id, title: existing.title || "Untitled playlist", href: `/admin/classes?playlistId=${id}` };
  }
}

// Matches the stored ID, or the URL of older records. The URL wins when both exist, because sync reads the URL.
export async function findPlaylistByListId(playlists, ytListId, excludeId = "") {
  if (!ytListId) return null;
  const rows = await playlists
    .find({ $or: [{ ytListId }, { ytPlaylistUrl: { $regex: ytListId } }] })
    .toArray();
  return rows.find((row) => String(row._id) !== String(excludeId)
    && (row.ytPlaylistUrl ? playlistIdFrom(row.ytPlaylistUrl) : row.ytListId) === ytListId) || null;
}

async function listIdFor(playlists, url, current) {
  const value = String(url || "").trim();
  const ytListId = playlistIdFrom(value);
  // An unchanged link stays editable, so existing duplicates can still be renamed and cleaned up.
  if (current && value === String(current.ytPlaylistUrl || "").trim()) return ytListId;
  if (value && !ytListId) throw new Error("Enter a valid YouTube playlist URL");
  const existing = await findPlaylistByListId(playlists, ytListId, current?._id);
  if (existing) throw new DuplicatePlaylistError(existing);
  return ytListId;
}

export async function createPlaylist(playlists, doc) {
  const ytListId = await listIdFor(playlists, doc.ytPlaylistUrl);
  return playlists.insertOne(ytListId ? { ...doc, ytListId } : doc);
}

export async function updatePlaylist(playlists, _id, doc) {
  const current = await playlists.findOne({ _id });
  if (!current) throw new Error("This playlist no longer exists.");
  const ytListId = await listIdFor(playlists, doc.ytPlaylistUrl, current);
  await playlists.updateOne({ _id }, ytListId ? { $set: { ...doc, ytListId } } : { $set: doc, $unset: { ytListId: "" } });
}

// Report only: decides which IDs to fill in and which playlists share one. Nothing is ever deleted.
export function planBackfill(rows, videoCounts = new Map()) {
  const set = [], invalid = [], groups = new Map();
  for (const row of rows) {
    const url = String(row.ytPlaylistUrl || "").trim();
    const ytListId = url ? playlistIdFrom(url) : row.ytListId || "";
    const info = { id: String(row._id), title: row.title || "", subjectId: row.subjectId || "", status: row.status || "published", videos: videoCounts.get(String(row._id)) || 0 };
    if (!ytListId) { if (url) invalid.push({ ...info, url }); continue; }
    if (row.ytListId !== ytListId) set.push({ _id: row._id, id: info.id, title: info.title, ytListId });
    if (!groups.has(ytListId)) groups.set(ytListId, []);
    groups.get(ytListId).push(info);
  }
  const duplicates = [...groups].filter(([, items]) => items.length > 1).map(([ytListId, playlists]) => ({ ytListId, playlists }));
  return { set, duplicates, invalid };
}

export async function runBackfill(repo, { apply = false } = {}) {
  const plan = planBackfill(await repo.listPlaylists(), await repo.videoCounts());
  if (apply) for (const item of plan.set) await repo.setListId(item._id, item.ytListId);
  return { applied: apply, ...plan };
}
