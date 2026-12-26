import { cardYears, matchesYear, subjectIdsOf, yearsOf } from "./years.mjs";
import { unstable_cache } from "next/cache";
import { col, oid } from "./db";
import { esc, withId } from "./util";
import { attachChannels } from "./channel-ui.mjs";
import { filterByYearSubject, interleaveFeed, paginate, visibleChannels } from "./public-browse.mjs";
import { approvedNoteClassIds, approvedNotesForClass } from "./note-submissions";
const pub = { status: { $ne: "draft" } };
const all = async (n, q = {}, sort = { order: 1, createdAt: 1 }, limit = 0) =>
  (await (await col(n)).find(q).sort(sort).limit(limit).toArray()).map(withId);
const cacheOptions = { revalidate: 300, tags: ["public-data"] };
const cachedSubjects = unstable_cache(() => all("subjects"), ["public-subjects-v1"], cacheOptions);
const cachedTeachers = unstable_cache(() => all("teachers"), ["public-teachers-v1"], cacheOptions);
const cachedPlaylists = unstable_cache(() => all("playlists"), ["public-playlists-v1"], cacheOptions);
const cachedChannels = unstable_cache(async () => {
  const [channels, splits] = await Promise.all([
    all("channels", {}, { title: 1 }),
    (await col("chapterSplits")).find({}, { projection: { playlistId: 1 } }).toArray(),
  ]);
  return { channels: channels.map(({ channelId, title, handle, thumbnail }) => ({ channelId, title, handle, thumbnail })), splits: splits.map((s) => ({ id: String(s._id), playlistId: s.playlistId })) };
}, ["public-channels-v1"], cacheOptions);
export const subjects = () => cachedSubjects();
export const teachers = () => cachedTeachers();
export async function ctx() {
  const [s, t, rows, ch] = await Promise.all([subjects(), teachers(), cachedPlaylists(), cachedChannels()]);
  const p = attachChannels(rows, ch.channels, ch.splits);
  const m = (a) => Object.fromEntries(a.map((x) => [x.id, x]));
  return { subj: m(s), teach: m(t), pl: m(p), channels: ch.channels };
}
// Years and extra subject names shown under a video or playlist, inherited from the playlist.
const tagView = (p, c) => ({
  years: yearsOf(p, c.subj[p.subjectId]),
  relatedSubjectIds: p.relatedSubjectIds || [],
  extraSubjects: (p.relatedSubjectIds || []).map((id) => c.subj[id]?.name).filter(Boolean),
});
const deco = (x, c) => {
  const p = c.pl[x.playlistId];
  return p && p.status !== "draft" ? { ...x, playlistTitle: p.title, subject: c.subj[x.subjectId] || c.subj[p.subjectId] || null, ...tagView(p, c), channel: p.channel, teacher: p.channel ? null : c.teach[p.teacherId] || null } : null;
};
async function withMeta(pls, c) {
  const agg = await (await col("classes")).aggregate([
    { $match: { ...pub, playlistId: { $in: pls.map((p) => p.id) } } },
    { $project: { playlistId: 1, ytId: 1, views: 1, order: 1, createdAt: 1 } },
    { $sort: { order: 1, createdAt: 1 } },
    { $group: { _id: "$playlistId", count: { $sum: 1 }, first: { $first: "$ytId" }, views: { $sum: "$views" } } },
  ]).toArray();
  const m = Object.fromEntries(agg.map((a) => [a._id, a]));
  return pls.filter((p) => m[p.id]).map((p) => {
    const subject = c.subj[p.subjectId];
    const teacher = p.channel ? null : c.teach[p.teacherId];
    return {
      channel: p.channel || null,
      id: p.id,
      title: p.title,
      subjectId: p.subjectId,
      ...tagView(p, c),
      teacherId: p.teacherId,
      lang: p.lang,
      count: m[p.id].count,
      first: m[p.id].first,
      views: m[p.id].views || 0,
      subject: subject ? {
        id: subject.id,
        name: subject.name,
        slug: subject.slug,
        icon: subject.icon,
        color: subject.color,
        imageUrl: subject.imageUrl,
        academicYear: subject.academicYear,
      } : null,
      teacher: teacher ? { id: teacher.id, name: teacher.name } : null,
    };
  });
}
const cachedPlaylistsMeta = unstable_cache(async () => {
  const c = await ctx();
  return { list: await withMeta(Object.values(c.pl).filter((p) => p.status !== "draft"), c), c };
}, ["public-playlists-meta-v2"], cacheOptions);
export async function playlistsMeta(filter = () => true) {
  const result = await cachedPlaylistsMeta();
  return { ...result, list: result.list.filter(filter) };
}
const cachedSubjectBySlug = unstable_cache(async (slug) => {
  const subject = await (await col("subjects")).findOne({ slug });
  return subject ? withId(subject) : null;
}, ["public-subject-by-slug-v1"], cacheOptions);
export const subjectBySlug = (slug) => cachedSubjectBySlug(slug);
const cachedSubjectPlaylistContext = unstable_cache(async (subject, includeMeta) => {
  const rawPlaylists = await (await col("playlists"))
    .find({ ...pub, $or: [{ subjectId: subject.id }, { relatedSubjectIds: subject.id }] }, {
      projection: { title: 1, subjectId: 1, relatedSubjectIds: 1, years: 1, teacherId: 1, lang: 1, order: 1, createdAt: 1, status: 1 },
    })
    .sort({ order: 1, createdAt: 1 })
    .toArray();
  const c = await ctx();
  const playlists = rawPlaylists.map(withId).map((p) => ({ ...p, ...tagView(p, c), channel: c.pl[p.id]?.channel || null }));
  const teacherIds = [...new Set(playlists.map((playlist) => playlist.teacherId).filter(Boolean))].map(oid).filter(Boolean);
  const rawTeachers = teacherIds.length
    ? await (await col("teachers")).find({ _id: { $in: teacherIds } }, { projection: { name: 1 } }).toArray()
    : [];
  const teachers = rawTeachers.map(withId);
  const teacherById = new Map(teachers.map((teacher) => [teacher.id, teacher]));
  let playlistCards = [];

  if (includeMeta && playlists.length) {
    const stats = await (await col("classes")).aggregate([
      { $match: { ...pub, playlistId: { $in: playlists.map((playlist) => playlist.id) } } },
      { $project: { playlistId: 1, ytId: 1, views: 1, order: 1, createdAt: 1 } },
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
          subject: { name: subject.name, color: subject.color },
          teacher: playlist.channel ? null : teacherById.get(playlist.teacherId) || null,
        };
      });
  }

  return { playlists, teachers, playlistCards };
}, ["public-subject-playlist-context-v2"], cacheOptions);
export const subjectPlaylistContext = (subject, includeMeta = false) =>
  cachedSubjectPlaylistContext(subject, includeMeta);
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
  const projection = {
    title: 1,
    playlistId: 1,
    ytId: 1,
    subjectId: 1,
    notePdfUrl: 1,
    infographicUrls: 1,
    duration: 1,
    views: 1,
    createdAt: 1,
  };
  const [rows, total] = await Promise.all([
    collection.find(query, { projection }).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),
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
        channel: playlist?.channel || null,
        years: playlist?.years || [],
        extraSubjects: playlist?.extraSubjects || [],
        teacher: playlist?.channel ? null : teacherById.get(playlist?.teacherId) || null,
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
    q.playlistId = { $in: Object.values(c.pl).filter((p) => subjectIdsOf(p).includes(sid)).map((p) => p.id) };
  }
  return (await all("classes", q, { createdAt: -1 }, limit)).map((x) => deco(x, c)).filter(Boolean);
}
const cachedHomepageFeed = unstable_cache(async (offset, limit, academicYear) => {
  const c = await ctx();
  const raw = (await (await col("classes"))
    .find({ ...pub }, {
      projection: {
        playlistId: 1,
        title: 1,
        ytId: 1,
        notePdfUrl: 1,
        infographicUrls: 1,
        duration: 1,
        views: 1,
        createdAt: 1,
        order: 1,
      },
    })
    .sort({ createdAt: -1 })
    .toArray()).map(withId);
  const classes = raw.map((x) => deco(x, c)).filter(Boolean).map((item) => ({
    ...item,
    teacherId: item.channel ? "" : c.pl[item.playlistId]?.teacherId || "",
    subject: item.subject ? {
      name: item.subject.name,
      color: item.subject.color,
      academicYear: item.subject.academicYear,
    } : null,
    teacher: item.teacher ? { name: item.teacher.name } : null,
  }));
  const preferred = academicYear && academicYear !== "All"
    ? classes.filter((x) => matchesYear(cardYears(x), academicYear))
    : classes;
  const source = preferred.length ? preferred : classes;

  const unique = interleaveFeed(source, academicYear);
  return { items: unique.slice(offset, offset + limit), total: unique.length };
}, ["public-homepage-feed-v3"], cacheOptions);
export function homepageFeed({ offset = 0, limit = 50, academicYear = "All" } = {}) {
  return cachedHomepageFeed(offset, limit, academicYear);
}
export async function classesByIds(ids) {
  const c = await ctx(), o = ids.map(oid).filter(Boolean);
  return (await all("classes", { ...pub, _id: { $in: o } })).map((x) => deco(x, c)).filter(Boolean);
}
export async function getWatch(pid, cid) {
  const c = await ctx(), p = c.pl[pid];
  if (!p || p.status === "draft") return null;
  const classesCollection = await col("classes");
  const [classRows, currentRow] = await Promise.all([
    classesCollection.find({ ...pub, playlistId: pid }, {
      projection: { title: 1, ytId: 1, order: 1, createdAt: 1 },
    }).sort({ order: 1, createdAt: 1 }).toArray(),
    classesCollection.findOne({ ...pub, playlistId: pid, _id: oid(cid) }),
  ]);
  if (!currentRow) return null;
  const classes = classRows.map(withId);
  const cur = withId(currentRow);
  const teacher = p.channel ? null : c.teach[p.teacherId] || null;
  const notes = await approvedNotesForClass(cid);
  return { p, classes, cur, ...tagView(p, c), subject: c.subj[p.subjectId] || null, teacher, channel: p.channel || null, notes };
}
// Where a video lives now, for links made before it was regrouped.
export async function movedPlaylistId(cid) {
  const _id = oid(cid);
  const row = _id && await (await col("classes")).findOne({ ...pub, _id });
  return row && (await ctx()).pl[row.playlistId]?.status !== "draft" ? row.playlistId : "";
}
export async function firstClass(pid) {
  const row = await (await col("classes"))
    .find({ ...pub, playlistId: pid }, { projection: { order: 1, createdAt: 1 } })
    .sort({ order: 1, createdAt: 1 })
    .limit(1)
    .next();
  return row ? withId(row) : null;
}
export async function search(q = "", f = {}, limit = 60) {
  const c = await ctx(), re = q ? new RegExp(esc(q), "i") : null, subs = Object.values(c.subj);
  const subjects = re ? subs.filter((s) => re.test(s.name) || re.test(s.slug) || re.test(s.description || "")) : [];
  let pls = Object.values(c.pl).filter((p) => p.status !== "draft");
  const sid = f.subject && subs.find((s) => s.slug === f.subject)?.id;
  if (f.subject) pls = pls.filter((p) => subjectIdsOf(p).includes(sid));
  if (f.teacher) pls = pls.filter((p) => p.teacherId === f.teacher);
  if (f.lang) pls = pls.filter((p) => p.lang === f.lang);
  const hit = (p) => !re || [p.title, p.description || "", subjectIdsOf(p).map((id) => c.subj[id]?.name || "").join(" "), c.teach[p.teacherId]?.name || "", p.channel?.name || ""].some((t) => re.test(t));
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
  const rows = await (await col("classes")).find(cond, {
    projection: {
      title: 1,
      playlistId: 1,
      subjectId: 1,
      ytId: 1,
      notePdfUrl: 1,
      infographicUrls: 1,
      duration: 1,
      views: 1,
      createdAt: 1,
    },
  }).sort({ createdAt: -1 }).limit(limit).toArray();
  const classes = rows.map(withId).map((x) => deco(x, c)).filter(Boolean).map((item) => ({
    ...item,
    subject: item.subject ? { name: item.subject.name, color: item.subject.color } : null,
    teacher: item.teacher ? { name: item.teacher.name } : null,
  }));
  return { subjects, playlists: await withMeta(hitPls, c), classes };
}

export async function publicChannels() {
  const [c, { list }] = await Promise.all([ctx(), playlistsMeta()]);
  return visibleChannels(c.channels.map((ch) => ({ id: ch.channelId, name: ch.title, handle: ch.handle || "", thumbnail: ch.thumbnail || "" })), list);
}
export async function publicChannelsPage(page, limit) {
  return paginate(await publicChannels(), page, limit);
}
export async function publicChannel(channelId, { tab = "videos", year = "", subject = "", playlistId = "", limit = 28 } = {}) {
  const channel = (await publicChannels()).find((ch) => ch.id === channelId);
  if (!channel) return null;
  const c = await ctx();
  const own = (await playlistsMeta((card) => card.channel?.id === channelId)).list;
  const filtered = filterByYearSubject(own, await subjects(), { year, subject });
  // `playlist` keeps old links working.
  if (playlistId && own.some((p) => p.id === playlistId)) filtered.playlists = filtered.playlists.filter((p) => p.id === playlistId);
  if (tab === "playlists") return { channel, ...filtered, classes: [], total: 0 };
  const query = { ...pub, playlistId: { $in: filtered.playlists.map((p) => p.id) } };
  const [rows, total] = await Promise.all([
    all("classes", query, playlistId ? { order: 1, createdAt: 1 } : { createdAt: -1 }, limit),
    (await col("classes")).countDocuments(query),
  ]);
  return { channel, ...filtered, classes: rows.map((x) => deco(x, c)).filter(Boolean), total };
}
