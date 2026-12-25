import { test } from "node:test";
import assert from "node:assert/strict";
import { findOverlaps, patchItem, publishItem, cachedScan } from "../lib/channel-import.mjs";
import { isProvisionalTitle, publishBlockers } from "../lib/review-rules.mjs";
import { attachChannels, formatDateTime } from "../lib/channel-ui.mjs";

// Minimal in-memory stand-in for the Mongo calls used here.
function memory(data) {
  const match = (row, q) => Object.entries(q).every(([key, want]) => {
    const got = key === "videos.ytId" ? row.videos?.map((v) => v.ytId) : row[key];
    if (want?.$in) return [got].flat().some((v) => want.$in.includes(v));
    return got === want;
  });
  return {
    oid: (id) => id,
    col: async (name) => {
      const rows = (data[name] ||= []);
      return {
        find: (q = {}) => ({ toArray: async () => rows.filter((r) => match(r, q)) }),
        findOne: async (q) => rows.find((r) => match(r, q)) || null,
        updateOne: async (q, { $set }) => Object.assign(rows.find((r) => match(r, q)) || {}, $set),
      };
    },
  };
}
const video = (ytId, extra = {}) => ({ ytId, title: ytId, action: "include", chapter: "c1", flags: [], ...extra });
const item = (extra) => ({ _id: "i1", ytListId: "L1", title: "Micro", status: "review", subjectId: "s1", skippedYtIds: [], stats: {}, chapters: [{ key: "c1", title: "Demand" }], videos: [video("a"), video("b")], ...extra });

test("one flag per type even with many queued copies", async () => {
  const other = (n) => ({ ytListId: `O${n}`, status: "review", channelId: "UC", videos: [video("a"), video("a")] });
  const flags = await findOverlaps(memory({ channelImportItems: [other(1), other(2), other(3)] }), ["a"]);
  assert.equal(flags.get("a").length, 1);
});

test("skipLive skips only live duplicates, keeps reuse, deletes nothing", async () => {
  const data = { channelImportItems: [item({ videos: [video("a"), video("b", { action: "reuse" }), video("c")] })], classes: [{ _id: "1", ytId: "a", playlistId: "p" }, { _id: "2", ytId: "b", playlistId: "p" }] };
  assert.deepEqual(await patchItem(memory(data), "i1", { skipLive: true }), { skipped: 1 });
  assert.deepEqual(data.channelImportItems[0].videos.map((v) => v.action), ["skip", "reuse", "include"]);
  assert.equal(data.classes.length, 2);
});

test("confirming a subject clears the stale prompt", async () => {
  const data = { channelImportItems: [item({ error: "Confirm the subject, then analyze again." })], subjects: [{ _id: "s1" }] };
  await patchItem(memory(data), "i1", { subjectId: "s1" });
  assert.equal(data.channelImportItems[0].error, "");
});

test("provisional titles block publishing with a fix", async () => {
  for (const title of ["", "Group 1", "Chapter 3", "New chapter", "অধ্যায় ২"]) assert.ok(isProvisionalTitle(title), title);
  assert.ok(!isProvisionalTitle("Chapter 3: Elasticity"));
  const bad = item({ chapters: [{ key: "c1", title: "Chapter 1" }] });
  assert.equal(publishBlockers(bad)[0].fix, "titles");
  await assert.rejects(publishItem(memory({ channelImportItems: [bad] }), "i1"), /missing chapter title for Chapter 1 \(2 videos\)/);
});

test("cached scan reads the DB only", async () => {
  assert.equal((await cachedScan(memory({ channelImports: [{ _id: "j", channelId: "UC", counts: { found: 2 } }] }), "UC")).cached, true);
  assert.equal((await cachedScan(memory({}), "UC")).cached, false);
});

test("channel attribution on source and chapter playlists", () => {
  const out = attachChannels([{ id: "p1", sourceChannelId: "UC" }, { id: "p2", chapterSplitKey: "s:c2" }], [{ channelId: "UC", title: "Econ TV" }], [{ id: "s", playlistId: "p1" }]);
  assert.deepEqual(out.map((p) => p.channel?.name), ["Econ TV", "Econ TV"]);
});

test("date and exact time in Dhaka", () => {
  assert.equal(formatDateTime("2026-12-24T13:20:00Z"), "24 Dec 2026, 07:20 PM");
});
