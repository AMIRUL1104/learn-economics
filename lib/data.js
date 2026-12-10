import { col, oid } from "./db";
import { esc, withId } from "./util";
import { refreshClasses, refreshTeacher } from "./stats";
import { approvedNoteClassIds, approvedNotesForClass } from "./note-submissions";
const pub = { status: { $ne: "draft" } };
const all = async (n, q = {}, sort = { order: 1, createdAt: 1 }, limit = 0) =>
  (await (await col(n)).find(q).sort(sort).limit(limit).toArray()).map(withId);
export const subjects = () => all("subjects");
export const teachers = () => all("teachers");
export async function ctx() {
  const [s, t, p] = await Promise.all([subjects(), teachers(), all("playlists")]);
  const m = (a) => Object.fromEntries(a.map((x) => [x.id, x]));
  return { subj: m(s), teach: m(t), pl: m(p) };
}
const deco = (x, c) => {
  const p = c.pl[x.playlistId];
  return p && p.status !== "draft" ? { ...x, playlistTitle: p.title, subject: c.subj[x.subjectId] || c.subj[p.subjectId] || null, teacher: c.teach[p.teacherId] || c.teach[p.teacherId] || null } : null;
};
async function withMeta(pls, c) {
  const agg = await (await col("classes")).aggregate([
    { $match: { ...pub, playlistId: { $in: pls.map((p) => p.id) } } }, { $sort: { order: 1, createdAt: 1 } },
    { $group: { _id: "$playlistId", count: { $sum: 1 }, first: { $first: "$ytId" }, views: { $sum: "$views" } } },
  ]).toArray();
  const m = Object.fromEntries(agg.map((a) => [a._id, a]));
  return pls.filter((p) => m[p.id]).map((p) => ({ ...p, count: m[p.id].count, first: m[p.id].first, views: m[p.id].views || 0, subject: c.subj[p.subjectId] || null, teacher: c.teach[p.teacherId] || null }));
}
export async function playlistsMeta(filter = () => true) {
  const c = await ctx();
  return { list: await withMeta(Object.values(c.pl).filter((p) => p.status !== "draft").filter(filter), c), c };
}
export async function subjectBySlug(slug) {
  const subject = await (await col("subjects")).findOne({ slug });
  return subject ? withId(subject) : null;
}
export async function subjectPlaylistContext(subject, includeMeta = false) {
  const rawPlaylists = await (await col("playlists"))
    .find({ subjectId: subject.id, ...pub })
    .sort({ order: 1, createdAt: 1 })
    .toArray();
  const playlists = rawPlaylists.map(withId);
  const teacherIds = [...new Set(playlists.map((playlist) => playlist.teacherId).filter(Boolean))].map(oid).filter(Boolean);
  const rawTeachers = teacherIds.length
    ? await (await col("teachers")).find({ _id: { $in: teacherIds } }).toArray()
    : [];
  const teachers = rawTeachers.map(withId);
  const teacherById = new Map(teachers.map((teacher) => [teacher.id, teacher]));
  let playlistCards = [];

  if (includeMeta && playlists.length) {
    const stats = await (await col("classes")).aggregate([
      { $match: { ...pub, playlistId: { $in: playlists.map((playlist) => playlist.id) } } },
      { $sort: { order: 1, createdAt: 1 } },
      { $group: { _id: "$playlistId", count: { $sum: 1 }, first: { $first: "$ytId" }, views: { $sum: "$views" } } },
    ]).toArray();
    const statsByPlaylist = new Map(stats.map((item) => [String(item._id), item]));
    playlistCards = playlists
      .filter((playlist) => statsByPlaylist.has(playlist.id))
      .map((playlist) => {
        const item = statsByPlaylist.get(playlist.id);
        return {
          ...playlist,
          count: item.count,
          first: item.first,
          views: item.views || 0,
          subject,
          teacher: teacherById.get(playlist.teacherId) || null,
        };
      });
  }

  return { playlists, teachers, playlistCards };
}
export async function subjectClassesPage({
  subject,
  playlists,
  teachers,
  teacherId = "",
  lang = "",
  view = "classes",
  skip = 0,
  limit = 24,
}) {
  const filteredPlaylists = playlists.filter((playlist) =>
    (!teacherId || playlist.teacherId === teacherId) && (!lang || playlist.lang === lang)
  );
  const query = { ...pub, playlistId: { $in: filteredPlaylists.map((playlist) => playlist.id) } };
  if (view === "notes") {
    const noteClassIds = (await approvedNoteClassIds()).map(oid).filter(Boolean);
    query.$or = [
      { notePdfUrl: { $exists: true, $nin: ["", null] } },
      { _id: { $in: noteClassIds } },
    ];
  }
  if (view === "infographics") query["infographicUrls.0"] = { $exists: true };

  const collection = await col("classes");
  const [rows, total] = await Promise.all([
    collection.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),
    collection.countDocuments(query),
  ]);
  const playlistById = new Map(filteredPlaylists.map((playlist) => [playlist.id, playlist]));
  const teacherById = new Map(teachers.map((teacher) => [teacher.id, teacher]));

  return {
    items: rows.map((row) => {
      const item = withId(row);
      const playlist = playlistById.get(item.playlistId);
      return {
        ...item,
        playlistTitle: playlist?.title || "",
        teacher: teacherById.get(playlist?.teacherId) || null,
        subject,
      };
    }),
    total,
  };
}
export async function latestClasses({ subject, limit = 24 } = {}) {
  const c = await ctx(), q = { ...pub };
  if (subject) {
    const sid = Object.values(c.subj).find((s) => s.slug === subject)?.id;
    q.playlistId = { $in: Object.values(c.pl).filter((p) => p.subjectId === sid).map((p) => p.id) };
  }
  return (await all("classes", q, { createdAt: -1 }, limit)).map((x) => deco(x, c)).filter(Boolean);
}
export async function homepageFeed({ offset = 0, limit = 50, academicYear = "All" } = {}) {
  const c = await ctx();
  const raw = await all("classes", { ...pub }, { createdAt: -1 });
  const classes = raw.map((x) => deco(x, c)).filter(Boolean);
  const preferred = academicYear && academicYear !== "All"
    ? classes.filter((x) => {
        const subjectYear = x.subject?.academicYear;
        return !subjectYear || subjectYear === "All" || subjectYear === academicYear;
      })
    : classes;
  const source = preferred.length ? preferred : classes;

  const byPlaylist = new Map();
  source.forEach((item) => {
    const key = item.playlistId;
    if (!byPlaylist.has(key)) byPlaylist.set(key, []);
    byPlaylist.get(key).push(item);
  });
  const groups = [...byPlaylist.entries()]
    .sort(([, a], [, b]) => {
      const aPreferred = academicYear !== "All" && a[0]?.subject?.academicYear === academicYear ? 1 : 0;
      const bPreferred = academicYear !== "All" && b[0]?.subject?.academicYear === academicYear ? 1 : 0;
      return bPreferred - aPreferred;
    })
    .map(([, items]) => items);

  const mixed = [];
  let added = true;
  let round = 0;
  while (added) {
    added = false;
    for (const group of groups) {
      for (let n = 0; n < 2 && round * 2 + n < group.length; n++) {
        mixed.push(group[round * 2 + n]);
        added = true;
      }
    }
    round++;
  }
  const unique = [...new Map(mixed.map((item) => [item.id, item])).values()];
  return { items: unique.slice(offset, offset + limit), total: unique.length };
}
export async function classesByIds(ids) {
  const c = await ctx(), o = ids.map(oid).filter(Boolean);
  return (await all("classes", { ...pub, _id: { $in: o } })).map((x) => deco(x, c)).filter(Boolean);
}
export async function getWatch(pid, cid) {
  const c = await ctx(), p = c.pl[pid];
  if (!p || p.status === "draft") return null;
  const classes = await all("classes", { ...pub, playlistId: pid });
  const cur = classes.find((x) => x.id === cid);
  if (!cur) return null;
  const teacher = c.teach[p.teacherId] || null, stale = (t) => !t || Date.now() - t > 12 * 3600e3;
  try {
    if (process.env.YOUTUBE_API_KEY) {
      if (stale(cur.statsAt)) Object.assign(cur, (await refreshClasses([cur]))[cur.ytId] || {});
      if (teacher?.channelUrl && stale(teacher.statsAt)) { const n = await refreshTeacher(teacher); if (n != null) teacher.subscribers = n; }
    }
  } catch {}
  const notes = await approvedNotesForClass(cid);
  return { p, classes, cur, subject: c.subj[p.subjectId] || null, teacher, notes };
}
export async function firstClass(pid) { return (await all("classes", { ...pub, playlistId: pid }))[0] || null; }
export async function search(q = "", f = {}, limit = 60) {
  const c = await ctx(), re = q ? new RegExp(esc(q), "i") : null, subs = Object.values(c.subj);
  const subjects = re ? subs.filter((s) => re.test(s.name) || re.test(s.slug) || re.test(s.description || "")) : [];
  let pls = Object.values(c.pl).filter((p) => p.status !== "draft");
  const sid = f.subject && subs.find((s) => s.slug === f.subject)?.id;
  if (f.subject) pls = pls.filter((p) => p.subjectId === sid);
  if (f.teacher) pls = pls.filter((p) => p.teacherId === f.teacher);
  if (f.lang) pls = pls.filter((p) => p.lang === f.lang);
  const hit = (p) => !re || [p.title, p.description || "", c.subj[p.subjectId]?.name || "", c.teach[p.teacherId]?.name || ""].some((t) => re.test(t));
  const hitPls = pls.filter(hit);
  const cond = { ...pub, playlistId: { $in: pls.map((p) => p.id) } };
  if (re) cond.$or = [{ title: re }, { description: re }, { tags: re }, { playlistId: { $in: hitPls.map((p) => p.id) } }];
  if (f.notes) {
    const noteClassIds = (await approvedNoteClassIds()).map(oid).filter(Boolean);
    cond.$and = [{
      $or: [
        { notePdfUrl: { $nin: ["", null] } },
        { _id: { $in: noteClassIds } },
      ],
    }];
  }
  if (f.info) cond["infographicUrls.0"] = { $exists: true };
  const classes = (await all("classes", cond, { createdAt: -1 }, limit)).map((x) => deco(x, c)).filter(Boolean);
  return { subjects, playlists: await withMeta(hitPls, c), classes };
}
