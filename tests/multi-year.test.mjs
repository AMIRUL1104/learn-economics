import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanTags, matchesYear, normalizeYear, YEARS } from "../lib/years.mjs";
import { parseAnalysis } from "../lib/analyze.mjs";
import { patchItem, publishItem, queueItems, stepImport } from "../lib/channel-import.mjs";
import { applyReanalysis, draftReanalysis } from "../lib/reanalyze.mjs";

const subjects = [
  { _id: "mic", name: "Microeconomics", academicYear: "Honours 1st Year" },
  { _id: "math", name: "Mathematics", academicYear: "Honours 1st Year" },
];

function memory(data) {
  let next = 0;
  const match = (row, q = {}) => Object.entries(q).every(([key, want]) => {
    if (key === "$or") return want.some((part) => match(row, part));
    const got = [key === "videos.ytId" ? row.videos?.map((v) => v.ytId) : row[key]].flat();
    if (want?.$in) return got.some((v) => want.$in.includes(v));
    if (want?.$regex !== undefined) return got.some((v) => new RegExp(want.$regex).test(v || ""));
    if (want?.$lt !== undefined) return row[key] < want.$lt;
    return got.includes(want);
  });
  const col = async (name) => {
    const rows = (data[name] ||= []);
    const add = (doc) => { rows.push({ _id: `${name}${++next}`, ...doc }); return rows.at(-1); };
    return {
      find: (q) => ({ toArray: async () => rows.filter((r) => match(r, q)) }),
      findOne: async (q) => rows.find((r) => match(r, q)) || null,
      createIndex: async () => {},
      insertOne: async (doc) => ({ insertedId: add(doc)._id }),
      updateOne: async (q, update, options = {}) => {
        let row = rows.find((r) => match(r, q));
        if (!row && options.upsert) row = add({ ...Object.fromEntries(Object.entries(q).filter(([k]) => !k.startsWith("$"))), ...update.$setOnInsert });
        if (row) Object.assign(row, update.$set);
        return { modifiedCount: row ? 1 : 0, matchedCount: row ? 1 : 0 };
      },
      deleteOne: async (q) => { const i = rows.findIndex((r) => match(r, q)); if (i >= 0) rows.splice(i, 1); },
    };
  };
  return { col, oid: (id) => id };
}

const reply = { chapters: [
  { title: "Demand", videos: [1], subjects: [1], years: ["Final Year", "Masters Preliminary"] },
  { title: "Matrices", videos: [2], subjects: [2, 1, 99], years: ["Masters Final", "nonsense"] },
] };

test("two Masters years stay separate; Final Year is 4th Year; old Masters matches both", () => {
  assert.equal(YEARS.length, 6);
  assert.equal(normalizeYear("Final Year"), "Honours 4th Year");
  assert.equal(normalizeYear("Masters"), "");
  assert.ok(!matchesYear(["Masters Preliminary"], "Masters Final"));
  assert.ok(matchesYear(["Masters"], "Masters Final") && matchesYear(["Masters"], "Masters Preliminary"));
  assert.deepEqual(cleanTags({ subjectId: "a", relatedSubjectIds: ["a", "b"] }).relatedSubjectIds, ["b"]);
});

test("parser keeps per-chapter tags and drops unknown values", () => {
  const out = parseAnalysis(reply, subjects, [{ ytId: "a" }, { ytId: "b" }]);
  assert.deepEqual(out.chapters[1].relatedSubjectIds, ["mic"]);
  assert.deepEqual(out.chapters[0].years, ["Honours 4th Year", "Masters Preliminary"]);
  assert.deepEqual(out.chapters[1].years, ["Masters Final"]);
});

test("integration: one-step analyze, edit, publish with per-chapter tags", async () => {
  const videos = ["a", "b"].map((ytId, i) => ({ ytId, title: ytId, position: i, action: "include", chapter: "", flags: [] }));
  const item = { _id: "i", importId: "j", channelId: "UC", ytListId: "PL", title: "Mixed", status: "staged", subjectId: "", skippedYtIds: [], chapters: [], stats: {}, updatedAt: new Date(), videos };
  const data = { subjects, channels: [{ channelId: "UC" }], channelImports: [{ _id: "j" }], channelImportItems: [item], aiCache: [], aiQuota: [] };
  const db = memory(data);
  let calls = 0;
  const deps = { now: () => new Date(), dailyCap: 10, analyze: async (_p, parse) => { calls++; return parse(reply); } };

  await queueItems(db, ["i"]);
  await stepImport(db, deps, "j");
  assert.equal(item.error, "");
  assert.equal(calls, 1);
  assert.deepEqual([item.status, item.chapters.length, item.subjectId], ["review", 2, "mic"]);

  await patchItem(db, "i", { chapters: [{ key: "c1", title: "Demand theory" }, { key: "c2", title: "Matrix algebra" }] });
  assert.deepEqual(item.chapters[0].years, ["Honours 4th Year", "Masters Preliminary"]);

  await publishItem(db, "i");
  const saved = data.playlists.map((p) => [p.title, p.subjectId, p.years]);
  assert.deepEqual(saved, [["Demand theory", "mic", ["Honours 4th Year", "Masters Preliminary"]], ["Matrix algebra", "math", ["Masters Final"]]]);
});

test("re-analyze moves videos, deletes none, keeps unassigned in place", async () => {
  const data = { subjects, playlists: [{ _id: "p", title: "Old", subjectId: "mic", status: "published" }], classes: ["a", "b", "c"].map((ytId, i) => ({ _id: ytId, ytId, title: ytId, playlistId: "p", order: i, subjectId: "mic", notePdfUrl: "keep" })) };
  const db = memory(data);
  await draftReanalysis(db, "p", async (_p, parse) => parse(reply));
  assert.equal(data.playlists[0].title, "Old");
  await applyReanalysis(db, "p", { chapters: [{ key: "c1", title: "Demand theory", subjectId: "mic" }, { key: "c2", title: "Matrix algebra", subjectId: "math", years: ["Masters Final"] }] });
  assert.equal(data.classes.length, 3);
  const [a, b, c] = data.classes;
  assert.deepEqual([a.playlistId, c.playlistId, b.movedFrom], ["p", "p", ["p"]]);
  assert.notEqual(b.playlistId, "p");
  assert.equal(b.notePdfUrl, "keep");
  assert.equal(data.playlists[1].subjectId, "math");
});

test("quick tag edits build on each other", async () => {
  const { applyPatch } = await import("../lib/channel-ui.mjs");
  const item = { chapters: [{ key: "c1", title: "A", years: [] }], videos: [] };
  const next = applyPatch(item, { chapters: [{ key: "c1", years: ["Masters Final"] }] });
  assert.deepEqual(next.chapters[0], { key: "c1", title: "A", years: ["Masters Final"] });
});
