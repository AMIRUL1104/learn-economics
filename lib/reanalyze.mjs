// Re-analyze a published playlist. The draft is stored apart; live data changes only on apply.
// Videos are moved, never deleted, and unassigned ones stay where they are.
import { analyzePlaylist } from "./analyze.mjs";
import { needsTitle } from "./review-rules.mjs";
import { cleanTags, subjectIdsOf } from "./years.mjs";

async function load({ col, oid }, playlistId) {
  const playlists = await col("playlists");
  const source = await playlists.findOne({ _id: oid(playlistId) });
  if (!source) throw new Error("This playlist no longer exists.");
  if (await (await col("chapterSplits")).findOne({ playlistId, status: { $in: ["pending", "publishing"] } })) {
    throw new Error("Approve the pending chapter review for this playlist first.");
  }
  const classes = (await (await col("classes")).find({ playlistId }).toArray())
    .sort((a, b) => (a.order || 0) - (b.order || 0));
  return { playlists, source, classes };
}

// `ask(prompt, parse)` must not be served from a cache.
export async function draftReanalysis(deps, playlistId, ask) {
  const { source, classes } = await load(deps, playlistId);
  if (!classes.length) throw new Error("This playlist has no videos.");
  const subjects = await (await deps.col("subjects")).find({}).toArray();
  const videos = classes.map((c) => ({ ytId: c.ytId, title: c.title }));
  const result = await analyzePlaylist(ask, subjects, source.title, videos);
  const draft = { playlistId, stamp: Date.now().toString(36), chapters: result.chapters, videos: result.videos };
  await (await deps.col("reanalysisDrafts")).updateOne({ playlistId }, { $set: draft }, { upsert: true });
  return draft;
}

export async function applyReanalysis(deps, playlistId, input = {}) {
  const drafts = await deps.col("reanalysisDrafts");
  const draft = await drafts.findOne({ playlistId });
  if (!draft) throw new Error("Run Re-analyze first.");
  const { playlists, source, classes } = await load(deps, playlistId);
  const known = new Set((await (await deps.col("subjects")).find({}).toArray()).map((s) => String(s._id)));
  const chapters = (input.chapters || draft.chapters).map((c) => ({ key: String(c.key), title: String(c.title || "").trim().slice(0, 180), ...cleanTags(c) }));
  const pick = new Map(draft.videos.map((v) => [v.ytId, input.assignments?.[v.ytId] ?? v.chapter]));
  const groups = chapters.map((chapter) => ({ ...chapter, classes: classes.filter((c) => pick.get(c.ytId) === chapter.key) })).filter((g) => g.classes.length);
  if (!groups.length) throw new Error("Assign at least one video to a chapter.");
  for (const group of groups) {
    if (!group.subjectId) throw new Error(`Choose a subject for "${group.title || "the unnamed chapter"}".`);
    if (subjectIdsOf(group).some((id) => !known.has(id))) throw new Error("Choose an existing subject.");
    if (groups.length > 1 && needsTitle(group, source.title)) throw new Error("Every chapter needs a real title.");
  }

  const classCollection = await deps.col("classes");
  // Videos follow their playlist's subject again.
  const follow = { subjectId: "" };
  for (const [index, group] of groups.entries()) {
    const tags = cleanTags(group);
    let targetId = playlistId;
    // The first chapter stays in the existing record, so its public link keeps working.
    if (index > 0) {
      const chapterSplitKey = `re:${playlistId}:${draft.stamp}:${group.key}`;
      await playlists.updateOne({ chapterSplitKey }, { $setOnInsert: {
        chapterSplitKey, title: group.title, ...tags, teacherId: source.teacherId || "", lang: source.lang,
        ytPlaylistUrl: "", description: "", order: source.order || 0, status: source.status || "published",
        source: "reanalysis", createdAt: new Date(),
        ...(source.sourceChannelId ? { sourceChannelId: source.sourceChannelId } : {}),
      } }, { upsert: true });
      targetId = String((await playlists.findOne({ chapterSplitKey }))._id);
    } else {
      await playlists.updateOne({ _id: source._id }, { $set: { ...tags, ...(groups.length > 1 ? { title: group.title } : {}) } });
    }
    for (const cls of group.classes) {
      await classCollection.updateOne({ _id: cls._id }, { $set: {
        ...follow, playlistId: targetId,
        // Stops a later YouTube sync of the old playlist from adding the video back.
        ...(targetId === playlistId ? {} : { movedFrom: [...new Set([...(cls.movedFrom || []), playlistId])] }),
      } });
    }
  }
  for (const cls of classes) if (!groups.some((g) => g.classes.includes(cls))) await classCollection.updateOne({ _id: cls._id }, { $set: follow });
  await (await deps.col("chapterSplits")).updateOne({ playlistId }, { $set: { subjectId: groups[0].subjectId } });
  await drafts.deleteOne({ playlistId });
  return { playlists: groups.length };
}
