import test from "node:test";
import assert from "node:assert/strict";
import { fakeDb } from "./fake-db.mjs";
import { deleteChannel, patchItem, publishItem, queueItems, rateLimit, scanChannel, stepImport } from "../lib/channel-import.mjs";
import { chapterCue, matchSubject, ruleGroups } from "../lib/chapter-rules.mjs";

const video = (ytId, title, extra = {}) => ({ ytId, title, description: "", position: 0, duration: 60, views: 1, ownerId: "UC1", ...extra });
const youtube = (videos) => ({
  playlists: async () => [{ ytListId: "PLnew0000000001", title: "Demand lectures" }, { ytListId: "PLlive000000001", title: "Old" }],
  videos: async () => videos,
});
function setup(videos = [video("v1", "Demand basics"), video("v2", "Supply basics")]) {
  const db = fakeDb({
    channels: [{ channelId: "UC1", title: "Econ" }],
    subjects: [{ _id: "s1", name: "Public Finance" }],
    playlists: [{ _id: "old", title: "Old", ytPlaylistUrl: "https://youtube.com/playlist?list=PLlive000000001" }],
    classes: [{ _id: "c0", ytId: "v1", playlistId: "old", notePdfUrl: "note.pdf", infographicUrls: [] }],
    rejectedVideoIds: [{ videoId: "bad" }],
  });
  const deps = {
    youtube: youtube(videos), dailyCap: 10, clock: new Date("2026-12-24T10:00:00Z"), calls: 0,
    now() { return this.clock; },
    analyze: async (_, parse) => { deps.calls++; return parse({ chapters: [{ title: "Demand", videos: [1] }, { title: "Supply", videos: [2] }] }); },
  };
  const items = () => db.data.channelImportItems;
  const start = async () => { const { id } = await scanChannel(db, deps.youtube, "UC1"); await stepImport(db, deps, id); return id; };
  return { db, deps, items, start };
}

test("scan stages only new playlists and keeps edits on rescan", async () => {
  const { db, deps, items } = setup();
  assert.deepEqual((await scanChannel(db, deps.youtube, "UC1")).counts, { found: 2, added: 1, alreadyLive: 1, alreadyStaged: 0 });
  items()[0].subjectId = "s1";
  assert.equal((await scanChannel(db, deps.youtube, "UC1")).counts.added, 0);
  assert.equal(items()[0].subjectId, "s1");
  assert.equal(db.data.playlists[0].sourceChannelId, "UC1");
});

test("fetch dedupes, skips rejected, flags overlaps and other channels", async () => {
  const { items, start, db } = setup([video("v1", "a"), video("v1", "a"), video("bad", "b"), video("v2", "c", { ownerId: "UC9" })]);
  await start();
  const [item] = items();
  assert.deepEqual(item.videos.map((v) => [v.ytId, v.action, v.foreign, v.flags.map((f) => f.type)]), [["v1", "include", false, ["live"]], ["v2", "include", true, []]]);
  assert.deepEqual(item.skippedYtIds, ["bad"]);
  assert.equal(db.data.classes.length, 1);
});

test("rules read chapter cues and leave ambiguity alone", () => {
  for (const title of ["Chapter 3 demand", "Ch-3", "অধ্যায় ৩", "৩য় অধ্যায়"]) assert.equal(chapterCue(title), 3, title);
  assert.equal(chapterCue("Chapter 1 and Chapter 2"), null);
  assert.equal(ruleGroups([video("a", "Intro", { description: "Chapter 2" })]).rest.length, 1);
  const subjects = [{ _id: "1", name: "Microeconomics-I", code: "212201" }, { _id: "2", name: "Microeconomics-II" }];
  assert.equal(matchSubject({ title: "Microeconomics lectures" }, subjects), "");
  assert.equal(matchSubject({ title: "Microeconomics II full course" }, subjects), "2");
  assert.equal(matchSubject({ title: "Honours 212201" }, subjects), "1");
});

test("AI subject suggestions need confirmation; chapter results are cached", async () => {
  const { db, deps, items, start } = setup();
  const id = await start();
  const chapterReply = deps.analyze;
  deps.analyze = async (_, parse) => { deps.calls++; return parse({ matches: [{ playlist: 1, subject: 1 }] }); };
  await queueItems(db, [items()[0]._id]);
  await stepImport(db, deps, id);
  assert.deepEqual([items()[0].status, items()[0].subjectId, items()[0].subjectSuggestion], ["review", "", "s1"]);
  deps.analyze = chapterReply;
  await patchItem(db, items()[0]._id, { subjectId: "s1" });
  for (let round = 0; round < 2; round++) {
    await queueItems(db, [items()[0]._id]);
    await stepImport(db, deps, id);
  }
  assert.equal(items()[0].chapters.length, 2);
  assert.equal(deps.calls, 2);
});

test("429 pauses the queue for Retry-After, and the daily cap holds", async () => {
  const { db, deps, items, start } = setup();
  const id = await start();
  items()[0].subjectId = "s1";
  const good = deps.analyze;
  deps.analyze = async () => { throw Object.assign(new Error("slow down"), { status: 429, retryAfter: "120" }); };
  await queueItems(db, [items()[0]._id]);
  const result = await stepImport(db, deps, id);
  assert.equal(result.paused, true);
  assert.equal(result.retryAt.toISOString(), "2026-12-24T10:02:00.000Z");
  assert.equal(items()[0].status, "waiting");
  assert.equal((await stepImport(db, deps, id)).paused, true);
  deps.clock = new Date("2026-12-24T10:03:00Z");
  deps.analyze = good;
  deps.dailyCap = 1;
  assert.equal((await stepImport(db, deps, id)).retryAt.toISOString(), "2026-12-25T00:00:00.000Z");
  assert.equal(rateLimit(new Error("boom")), 0);
  assert.equal(rateLimit(new Error("429. Please retry in 37.5s")), 38);
});

test("publish reuses approval logic and notes, and keeps skips", async () => {
  const { db, deps, items, start } = setup();
  const id = await start();
  items()[0].subjectId = "s1";
  await queueItems(db, [items()[0]._id]);
  await stepImport(db, deps, id);
  assert.equal(db.data.playlists.length, 1);
  await patchItem(db, items()[0]._id, { videos: { v1: { action: "reuse" } } });
  const { playlistId } = await publishItem(db, items()[0]._id);
  await publishItem(db, items()[0]._id);
  assert.equal(db.data.playlists.length, 3);
  assert.equal(db.data.playlists.find((p) => p._id === playlistId).status, "published");
  assert.equal(db.data.classes.length, 3);
  assert.equal(db.data.classes.find((c) => c.playlistId === playlistId && c.ytId === "v1").notePdfUrl, "note.pdf");
  await deleteChannel(db, "UC1");
  assert.equal(db.data.playlists.length, 3);
  assert.equal(db.data.channels.length, 0);
});

test("publish re-checks duplicates made after staging", async () => {
  const { db, deps, items, start } = setup();
  const id = await start();
  items()[0].subjectId = "s1";
  await queueItems(db, [items()[0]._id]);
  await stepImport(db, deps, id);
  db.data.classes.push({ _id: "c9", ytId: "v2", playlistId: "old" });
  await assert.rejects(publishItem(db, items()[0]._id), /changed since staging/);
  db.data.playlists.push({ _id: "manual", title: "Manual", ytListId: "PLnew0000000001" });
  await assert.rejects(publishItem(db, items()[0]._id), /Already added as Manual/);
  assert.equal(items()[0].status, "dismissed");
});
