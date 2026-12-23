import test from "node:test";
import assert from "node:assert/strict";
import { checkChapters, commitSplit, groupChapters } from "../lib/chapter-split.mjs";

// Minimal in-memory stand-in for the MongoDB calls used by the module.
function fakeDb(seed) {
  const data = {};
  let n = 0;
  const match = (doc, query) => Object.entries(query).every(([k, v]) => {
    if (k === "$or") return v.some((q) => match(doc, q));
    if (v?.$ne !== undefined) return doc[k] !== v.$ne;
    if (v?.$in) return v.$in.includes(doc[k]);
    if (v?.$lt) return doc[k] < v.$lt;
    return doc[k] === v;
  });
  const col = async (name) => {
    const rows = (data[name] ||= []);
    return {
      createIndex: async () => {},
      findOne: async (q) => structuredClone(rows.find((d) => match(d, q)) || null),
      async updateOne(q, u, o = {}) {
        let doc = rows.find((d) => match(d, q));
        if (!doc && o.upsert) rows.push((doc = { _id: `id${++n}`, ...q, ...u.$setOnInsert }));
        else if (!doc) return { modifiedCount: 0 };
        Object.assign(doc, structuredClone(u.$set || {}));
        return { modifiedCount: 1 };
      },
    };
  };
  for (const [name, rows] of Object.entries(seed)) data[name] = rows;
  return { data, col, oid: String };
}

const videos = [1, 2, 3, 4].map((i) => ({ ytId: `video00000${i}`, title: `Video ${i}`, position: i - 1 }));
const setup = (reply) => {
  const db = fakeDb({
    subjects: [{ _id: "s1", name: "Microeconomics" }],
    playlists: [{ _id: "p1", title: "Full course", subjectId: "s1", teacherId: "t1", lang: "English", status: "draft" }],
    classes: [],
  });
  db.calls = 0;
  db.analyze = async (_, parse) => { db.calls++; return parse(reply); };
  db.run = (list = videos) => checkChapters(db, db.data.playlists[0], "PLx", list, { publishStatus: "published" });
  return db;
};
const multi = { chapters: [{ title: "Demand", videos: [1, 2] }, { title: "Supply", videos: [3] }] };

test("single chapter passes through and is not re-analysed", async () => {
  const db = setup({ chapters: [{ title: "Demand", videos: [1, 2, 3, 4] }] });
  assert.deepEqual(await db.run(), {});
  assert.deepEqual(await db.run(), {});
  assert.equal(db.calls, 1);
  assert.equal(db.data.playlists.length, 1);
});

test("multiple chapters are staged with an extra bucket and nothing goes live", async () => {
  const db = setup(multi);
  const gate = await db.run();
  assert.equal(gate.needsApproval, true);
  assert.deepEqual(gate.split.videos.map((v) => v.chapter), ["c1", "c1", "c2", ""]);
  assert.equal(db.data.classes.length, 0);
  assert.equal(db.data.playlists[0].status, "draft");
  await db.run();
  assert.equal(db.calls, 1);
});

test("a video listed in two chapters stays unassigned", () => {
  const out = groupChapters({ chapters: [{ title: "A", videos: [1, 9] }, { title: "B", videos: [1, 2] }] }, videos.slice(0, 2));
  assert.deepEqual(out.videos.map((v) => v.chapter), ["", "c2"]);
});

test("approval creates playlists, applies adjustments, and is idempotent", async () => {
  const db = setup(multi);
  const { split } = await db.run();
  const first = await commitSplit(db, split.id, { assignments: { video000002: "c2" } });
  assert.deepEqual(await commitSplit(db, split.id), first);
  const [source, second, extra] = db.data.playlists;
  assert.equal(db.data.playlists.length, 3);
  assert.deepEqual([source.title, source.status], ["Demand", "published"]);
  assert.deepEqual([second.title, second.status, second.subjectId, second.lang], ["Supply", "published", "s1", "English"]);
  assert.equal(extra.status, "draft");
  assert.equal(db.data.classes.length, 4);
  assert.equal(db.data.classes.filter((c) => c.playlistId === second._id).length, 2);
  assert.equal(db.data.classes.find((c) => c.playlistId === extra._id).status, "draft");
  assert.deepEqual(await db.run(), { alreadySplit: true });
});

test("approval moves existing classes instead of duplicating them", async () => {
  const db = setup(multi);
  db.data.classes.push({ _id: "old", ytId: "video000003", playlistId: "p1", notePdfUrl: "note.pdf", status: "published" });
  const { split } = await db.run();
  await commitSplit(db, split.id);
  assert.equal(db.data.classes.length, 4);
  const moved = db.data.classes.find((c) => c._id === "old");
  assert.notEqual(moved.playlistId, "p1");
  assert.equal(moved.notePdfUrl, "note.pdf");
});

test("a new video after approval needs approval and joins the existing chapter", async () => {
  const db = setup(multi);
  await commitSplit(db, (await db.run()).split.id);
  db.analyze = async (_, parse) => parse({ chapters: [{ title: "Supply", videos: [1] }] });
  const { split } = await db.run([...videos, { ytId: "video000005", title: "Supply 2", position: 4 }]);
  assert.equal(split.videos.length, 1);
  await commitSplit(db, split.id);
  assert.equal(db.data.playlists.length, 3);
  assert.equal(db.data.classes.length, 5);
});

test("AI failure writes nothing", async () => {
  const db = setup(multi);
  db.analyze = async () => { throw new Error("All models failed"); };
  await assert.rejects(db.run(), /All models failed/);
  assert.equal(db.data.chapterSplits.length, 0);
  assert.equal(db.data.classes.length, 0);
});

test("a failed approval can be retried with different assignments without duplicates", async () => {
  const db = setup(multi);
  const { split } = await db.run();
  const col = db.col;
  let fail = true;
  db.col = async (name) => {
    const real = await col(name);
    return name !== "chapterSplits" ? real : {
      ...real,
      updateOne: async (q, u, o) => {
        if (fail && u.$set?.status === "approved") { fail = false; throw new Error("boom"); }
        return real.updateOne(q, u, o);
      },
    };
  };
  await assert.rejects(commitSplit(db, split.id), /boom/);
  await commitSplit(db, split.id, { assignments: { video000003: "c1" } });
  assert.equal(db.data.classes.length, 4);
});
