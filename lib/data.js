import { unstable_cache } from "next/cache";
import { col, oid } from "./db";
import { esc, withId } from "./util";
import { attachChannels } from "./channel-ui.mjs";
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
const deco = (x, c) => {
  const p = c.pl[x.playlistId];
  return p && p.status !== "draft" ? { ...x, playlistTitle: p.title, subject: c.subj[x.subjectId] || c.subj[p.subjectId] || null, channel: p.channel, teacher: p.channel ? null : c.teach[p.teacherId] || null } : null;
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
}, ["public-playlists-meta-v1"], cacheOptions);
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
    .find({ subjectId: subject.id, ...pub }, {
      projection: { title: 1, subjectId: 1, teacherId: 1, lang: 1, order: 1, createdAt: 1, status: 1 },
    })
    .sort({ order: 1, createdAt: 1 })
    .toArray();
  const known = (await ctx()).pl;
  const playlists = rawPlaylists.map(withId).map((p) => ({ ...p, channel: known[p.id]?.channel || null }));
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
}, ["public-subject-playlist-context-v1"], cacheOptions);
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
    q.playlistId = { $in: Object.values(c.pl).filter((p) => p.subjectId === sid).map((p) => p.id) };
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
      },
    })
    .sort({ createdAt: -1 })
    .toArray()).map(withId);
  const classes = raw.map((x) => deco(x, c)).filter(Boolean).map((item) => ({
    ...item,
    subject: item.subject ? {
      name: item.subject.name,
      color: item.subject.color,
      academicYear: item.subject.academicYear,
    } : null,
    teacher: item.teacher ? { name: item.teacher.name } : null,
  }));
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
}, ["public-homepage-feed-v1"], cacheOptions);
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
  return { p, classes, cur, subject: c.subj[p.subjectId] || null, teacher, channel: p.channel || null, notes };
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
  if (f.subject) pls = pls.filter((p) => p.subjectId === sid);
  if (f.teacher) pls = pls.filter((p) => p.teacherId === f.teacher);
  if (f.lang) pls = pls.filter((p) => p.lang === f.lang);
  const hit = (p) => !re || [p.title, p.description || "", c.subj[p.subjectId]?.name || "", c.teach[p.teacherId]?.name || "", p.channel?.name || ""].some((t) => re.test(t));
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
  const c = await ctx();
  const counts = {};
  for (const card of (await playlistsMeta()).list) if (card.channel) counts[card.channel.id] = (counts[card.channel.id] || 0) + 1;
  return c.channels.map((ch) => ({ id: ch.channelId, name: ch.title, handle: ch.handle || "", thumbnail: ch.thumbnail || "", playlists: counts[ch.channelId] || 0 }));
}
export async function publicChannel(channelId, playlistId = "", limit = 24) {
  const channel = (await publicChannels()).find((ch) => ch.id === channelId);
  if (!channel) return null;
  const c = await ctx();
  const playlists = (await playlistsMeta((card) => card.channel?.id === channelId)).list;
  const selected = playlists.find((p) => p.id === playlistId) || null;
  const query = { ...pub, playlistId: { $in: selected ? [selected.id] : playlists.map((p) => p.id) } };
  const [rows, total] = await Promise.all([
    all("classes", query, selected ? { order: 1, createdAt: 1 } : { createdAt: -1 }, limit),
    (await col("classes")).countDocuments(query),
  ]);
  return { channel, playlists, selected, classes: rows.map((x) => deco(x, c)).filter(Boolean), total };
}
