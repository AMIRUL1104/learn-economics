import { col, oid } from "@/lib/db";

export async function noteSubmissions() {
  const collection = await col("noteSubmissions");
  if (!global._noteSubmissionIndexes) {
    global._noteSubmissionIndexes = Promise.all([
      collection.createIndex({ classId: 1, status: 1, submittedAt: -1 }),
      collection.createIndex({ status: 1, classId: 1 }),
      collection.createIndex({ status: 1, submittedAt: 1 }),
      collection.createIndex({ classId: 1, contentHash: 1, status: 1 }),
      collection.createIndex({ ipHash: 1, submittedAt: -1 }),
    ]).catch((error) => {
      global._noteSubmissionIndexes = null;
      throw error;
    });
  }
  await global._noteSubmissionIndexes;
  return collection;
}

export async function approvedNotesForClass(classId) {
  const rows = await (await noteSubmissions())
    .find({ classId, status: "approved" }, { projection: { fileName: 1, submittedAt: 1 } })
    .sort({ submittedAt: 1 })
    .toArray();
  return rows.map((row) => ({
    id: String(row._id),
    fileName: row.fileName,
    submittedAt: row.submittedAt,
  }));
}

export async function approvedNoteClassIds() {
  return (await (await noteSubmissions()).distinct("classId", { status: "approved" })).map(String);
}

export async function pendingNotesPage({ skip = 0, limit = 25 } = {}) {
  const collection = await noteSubmissions();
  const query = { status: "pending" };
  const [rows, total] = await Promise.all([
    collection.find(query, { projection: { classId: 1, fileName: 1, submittedAt: 1 } })
      .sort({ submittedAt: 1 }).skip(skip).limit(limit).toArray(),
    collection.countDocuments(query),
  ]);
  const classIds = [...new Set(rows.map((row) => row.classId))].map(oid).filter(Boolean);
  const classes = classIds.length
    ? await (await col("classes")).find({ _id: { $in: classIds } }, { projection: { title: 1, playlistId: 1, status: 1 } }).toArray()
    : [];
  const playlistIds = [...new Set(classes.map((item) => item.playlistId))].map(oid).filter(Boolean);
  const playlists = playlistIds.length
    ? await (await col("playlists")).find({ _id: { $in: playlistIds } }, { projection: { title: 1 } }).toArray()
    : [];
  const classById = new Map(classes.map((item) => [String(item._id), item]));
  const playlistById = new Map(playlists.map((item) => [String(item._id), item]));

  return {
    rows: rows.map((row) => {
      const item = classById.get(row.classId);
      const playlist = item && playlistById.get(item.playlistId);
      return {
        id: String(row._id),
        classId: row.classId,
        fileName: row.fileName,
        submittedAt: row.submittedAt,
        classTitle: item?.title || "Unavailable class",
        playlistId: item?.playlistId || "",
        playlistTitle: playlist?.title || "",
      };
    }),
    total,
  };
}
