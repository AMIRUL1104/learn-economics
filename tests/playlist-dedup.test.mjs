import test from "node:test";
import assert from "node:assert/strict";
import { createPlaylist, runBackfill, updatePlaylist } from "../lib/playlist-dedup.mjs";

const ID = "PLabcdefghij123";
const url = `https://www.youtube.com/playlist?list=${ID}`;

// In-memory stand-in for the playlists collection. No database is involved.
function fake(rows = []) {
  const writes = [];
  const match = (doc, q) => Object.entries(q).every(([k, v]) => {
    if (k === "$or") return v.some((item) => match(doc, item));
    if (v?.$regex) return new RegExp(v.$regex).test(doc[k] || "");
    return doc[k] === v;
  });
  return {
    rows, writes,
    find: (q) => ({ toArray: async () => rows.filter((row) => match(row, q)) }),
    findOne: async (q) => rows.find((row) => match(row, q)) || null,
    insertOne: async (doc) => { writes.push("insert"); rows.push({ _id: `n${rows.length}`, ...doc }); },
    updateOne: async (q, u) => {
      writes.push("update");
      const row = rows.find((item) => match(item, q));
      Object.assign(row, u.$set);
      for (const key of Object.keys(u.$unset || {})) delete row[key];
    },
  };
}

test("create stores the normalized ID", async () => {
  const db = fake();
  await createPlaylist(db, { title: "Demand", ytPlaylistUrl: `https://youtu.be/dQw4w9WgXcQ?list=${ID}&index=2` });
  assert.equal(db.rows[0].ytListId, ID);
});

test("a different URL for the same playlist is refused before any write", async () => {
  for (const stored of [{ ytListId: ID, ytPlaylistUrl: url }, { ytPlaylistUrl: `https://m.youtube.com/watch?v=a&list=${ID}` }, { ytPlaylistUrl: ID }]) {
    const db = fake([{ _id: "old", title: "Demand", ...stored }]);
    await assert.rejects(createPlaylist(db, { ytPlaylistUrl: url }), (error) => {
      assert.equal(error.message, "Already added as Demand");
      assert.equal(error.duplicate.href, "/admin/classes?playlistId=old");
      return true;
    });
    assert.deepEqual(db.writes, []);
  }
});

test("a longer ID that merely contains this one is not a duplicate", async () => {
  const db = fake([{ _id: "old", ytPlaylistUrl: `${url}XYZ` }]);
  await createPlaylist(db, { ytPlaylistUrl: url });
  assert.equal(db.rows.length, 2);
});

test("unreadable links are refused, empty links are allowed", async () => {
  const db = fake();
  await assert.rejects(createPlaylist(db, { ytPlaylistUrl: "https://youtube.com/@channel" }), /valid YouTube playlist URL/);
  await createPlaylist(db, { ytPlaylistUrl: "" });
  assert.ok(!("ytListId" in db.rows[0]));
});

test("edit blocks taking another playlist's link but keeps existing records editable", async () => {
  const db = fake([
    { _id: "a", title: "First", ytPlaylistUrl: url },
    { _id: "b", title: "Legacy copy", ytPlaylistUrl: url },
    { _id: "c", title: "Other", ytPlaylistUrl: "" },
  ]);
  await assert.rejects(updatePlaylist(db, "c", { ytPlaylistUrl: url }), /Already added as First/);
  assert.deepEqual(db.writes, []);
  await updatePlaylist(db, "b", { title: "Renamed", ytPlaylistUrl: url });
  assert.equal(db.rows[1].title, "Renamed");
  await updatePlaylist(db, "b", { ytPlaylistUrl: "" });
  assert.ok(!("ytListId" in db.rows[1]));
});

test("backfill is report-only by default and reports duplicates without deleting", async () => {
  const rows = [{ _id: "a", ytPlaylistUrl: url }, { _id: "b", ytPlaylistUrl: ID }, { _id: "c", ytPlaylistUrl: "bad" }];
  const writes = [];
  const repo = { listPlaylists: async () => rows, videoCounts: async () => new Map([["a", 3]]), setListId: async (id) => writes.push(id) };
  const report = await runBackfill(repo);
  assert.deepEqual(writes, []);
  assert.deepEqual(report.duplicates[0].playlists.map((p) => [p.id, p.videos]), [["a", 3], ["b", 0]]);
  assert.equal(report.invalid.length, 1);
  await runBackfill(repo, { apply: true });
  assert.deepEqual(writes, ["a", "b"]);
  assert.equal(rows.length, 3);
});
