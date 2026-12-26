import { matchesYear, subjectIdsOf, yearsOf } from "./years.mjs";
export const SORTS = [
  ["newest", "Newest first"], ["oldest", "Oldest first"], ["az", "Title A–Z"], ["za", "Title Z–A"],
  ["videos_desc", "Most videos"], ["videos_asc", "Fewest videos"],
];
export const DEFAULT_FILTERS = { search: "", sort: "newest", subjectId: "", year: "", teacherId: "", lang: "", status: "" };

export function readFilters(source = {}) {
  const get = (key) => {
    const value = typeof source.get === "function" ? source.get(key) : source[key];
    return typeof value === "string" ? value : "";
  };
  const filters = Object.fromEntries(Object.keys(DEFAULT_FILTERS).map((key) => [key, get(key)]));
  if (!SORTS.some(([value]) => value === filters.sort)) filters.sort = DEFAULT_FILTERS.sort;
  return filters;
}

export function filterQuery(filters) {
  return new URLSearchParams(Object.entries(filters).filter(([key, value]) => value && value !== DEFAULT_FILTERS[key])).toString();
}

const collator = new Intl.Collator(["en", "bn"], { sensitivity: "base", numeric: true });

export function selectPlaylists(rows, counts, subjects, filters) {
  const years = new Map(subjects.map((subject) => [String(subject._id ?? subject.id), subject.academicYear || "All"]));
  const term = filters.search.trim().toLowerCase();
  const time = (row) => new Date(row.createdAt || 0).getTime();
  const count = (row) => counts.get(String(row._id)) || 0;
  const newest = (a, b) => time(b) - time(a) || String(b._id).localeCompare(String(a._id));
  const title = (a, b) => collator.compare(a.title || "", b.title || "");
  const compare = {
    newest,
    oldest: (a, b) => newest(b, a),
    az: (a, b) => title(a, b) || newest(a, b),
    za: (a, b) => title(b, a) || newest(a, b),
    videos_desc: (a, b) => count(b) - count(a) || newest(a, b),
    videos_asc: (a, b) => count(a) - count(b) || newest(a, b),
  }[filters.sort] || newest;
  return rows.filter((row) =>
    (!term || [row.title, row.description].some((value) => String(value || "").toLowerCase().includes(term)))
    && (!filters.subjectId || subjectIdsOf(row).includes(filters.subjectId))
    && (!filters.year || matchesYear(yearsOf(row, { academicYear: years.get(String(row.subjectId)) }), filters.year))
    && (!filters.teacherId || (filters.teacherId === "none" ? !row.teacherId : String(row.teacherId) === filters.teacherId))
    && (!filters.lang || row.lang === filters.lang)
    && (!filters.status || (row.status === "draft" ? "draft" : "published") === filters.status),
  ).sort(compare);
}

// Moves classes to the end of an existing playlist. Videos the target already has stay where they are.
export async function appendClasses({ col, oid }, targetId, classIds) {
  const playlists = await col("playlists");
  const classes = await col("classes");
  const target = oid(targetId) && await playlists.findOne({ _id: oid(targetId) });
  if (!target) throw new Error("Choose an existing playlist.");
  const ids = [...new Set((Array.isArray(classIds) ? classIds : []).map(String))].map(oid).filter(Boolean);
  if (!ids.length) throw new Error("Select at least one video.");

  const selected = await classes.find({ _id: { $in: ids } }).toArray();
  if (!selected.length) throw new Error("The selected videos no longer exist.");
  const moving = selected.filter((item) => item.playlistId !== targetId)
    .sort((a, b) => (a.order || 0) - (b.order || 0));
  const sources = new Map();
  for (const id of new Set(moving.map((item) => item.playlistId))) {
    const review = await (await col("chapterSplits")).findOne({ playlistId: id, status: { $in: ["pending", "publishing"] } });
    if (review) throw new Error("Approve the pending chapter review for the source playlist first.");
    sources.set(id, oid(id) && await playlists.findOne({ _id: oid(id) }));
  }

  const existing = await classes.find({ playlistId: targetId }).toArray();
  const have = new Set(existing.map((item) => item.ytId));
  let order = Math.max(0, ...existing.map((item) => Number(item.order) || 0));
  let moved = 0;
  for (const item of moving) {
    if (have.has(item.ytId)) continue;
    // A draft inherited from a hidden playlist (e.g. extra videos) goes live with a published target.
    const publish = sources.get(item.playlistId)?.status === "draft" && target.status !== "draft";
    await classes.updateOne({ _id: item._id }, { $set: {
      playlistId: targetId,
      subjectId: target.subjectId,
      order: ++order,
      // Remembered so a later YouTube sync of the old playlist does not add the video back.
      movedFrom: [...new Set([...(item.movedFrom || []), item.playlistId])].filter((id) => id !== targetId),
      ...(publish ? { status: "published" } : {}),
    } });
    have.add(item.ytId);
    moved++;
  }
  return { moved, skipped: selected.length - moved };
}

export function excludeMoved(videos, movedClasses) {
  const gone = new Set(movedClasses.map((item) => item.ytId));
  return videos.filter((video) => !gone.has(video.ytId));
}

export async function followSubjectChange({ col }, playlistId, previous, next) {
  if (!previous || previous === next) return;
  await (await col("classes")).updateMany({ playlistId, subjectId: previous }, { $set: { subjectId: "" } });
  await (await col("chapterSplits")).updateOne({ playlistId }, { $set: { subjectId: next } });
}
