import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DEFAULT_FILTERS, appendClasses, excludeMoved, filterQuery, readFilters, selectPlaylists } from "../lib/playlist-admin.mjs";

const rows = [
  { _id: "a", title: "Supply", subjectId: "s1", teacherId: "t1", lang: "English", status: "published", createdAt: new Date("2026-01-01") },
  { _id: "b", title: "demand", subjectId: "s2", teacherId: "", lang: "বাংলা", status: "draft", createdAt: new Date("2026-03-01") },
  { _id: "c", title: "Elasticity", subjectId: "s1", teacherId: "t2", lang: "বাংলা", createdAt: new Date("2026-02-01") },
];
const subjects = [{ _id: "s1", academicYear: "Honours 1st Year" }, { _id: "s2", academicYear: "Masters" }];
const counts = new Map([["a", 5], ["c", 9]]);
const ids = (filters) => selectPlaylists(rows, counts, subjects, { ...DEFAULT_FILTERS, ...filters }).map((row) => row._id).join("");

test("sorts by date, title and video count, newest first by default", () => {
  assert.equal(ids({}), "bca");
  assert.equal(ids({ sort: "oldest" }), "acb");
  assert.equal(ids({ sort: "az" }), "bca");
  assert.equal(ids({ sort: "za" }), "acb");
  assert.equal(ids({ sort: "videos_desc" }), "cab");
  assert.equal(ids({ sort: "videos_asc" }), "bac");
});

test("filters combine across subject, year, teacher, language, status and search", () => {
  assert.equal(ids({ subjectId: "s1" }), "ca");
  assert.equal(ids({ year: "Masters" }), "b");
  assert.equal(ids({ teacherId: "none" }), "b");
  assert.equal(ids({ lang: "বাংলা", status: "published" }), "c");
  assert.equal(ids({ year: "Honours 1st Year", search: "sup" }), "a");
});

test("query parameters are validated and round-trip", () => {
  assert.equal(readFilters({ sort: "bogus", year: ["x"] }).sort, "newest");
  assert.equal(filterQuery(DEFAULT_FILTERS), "");
  const filters = { ...DEFAULT_FILTERS, sort: "az", year: "Masters" };
  assert.deepEqual(readFilters(new URLSearchParams(filterQuery(filters))), filters);
});

function fakeDb(data) {
  const match = (doc, query) => Object.entries(query).every(([key, value]) => value?.$in ? value.$in.includes(doc[key]) : doc[key] === value);
  const col = async (name) => ({
    findOne: async (query) => (data[name] || []).find((doc) => match(doc, query)) || null,
    find: (query) => ({ toArray: async () => structuredClone((data[name] || []).filter((doc) => match(doc, query))) }),
    updateOne: async (query, update) => Object.assign(data[name].find((doc) => match(doc, query)), update.$set),
  });
  return { col, oid: String };
}
const library = () => ({
  playlists: [{ _id: "src", subjectId: "s1", status: "draft" }, { _id: "dst", subjectId: "s2", status: "published" }],
  classes: [
    { _id: "1", playlistId: "dst", ytId: "x", order: 4 },
    { _id: "2", playlistId: "src", ytId: "z", order: 2, status: "draft" },
    { _id: "3", playlistId: "src", ytId: "y", order: 1, status: "draft" },
    { _id: "4", playlistId: "src", ytId: "x", order: 3, status: "draft" },
  ],
  chapterSplits: [],
});

test("append keeps source order, skips duplicates and is idempotent", async () => {
  const data = library();
  const db = fakeDb(data);
  assert.deepEqual(await appendClasses(db, "dst", ["2", "3", "4", "2"]), { moved: 2, skipped: 1 });
  assert.deepEqual(await appendClasses(db, "dst", ["2", "3"]), { moved: 0, skipped: 2 });
  const [kept, z, y, duplicate] = data.classes;
  assert.deepEqual([kept.order, y.order, z.order], [4, 5, 6]);
  assert.deepEqual([z.playlistId, z.subjectId, z.status, z.movedFrom], ["dst", "s2", "published", ["src"]]);
  assert.equal(duplicate.playlistId, "src");
});

test("append is refused while the source awaits chapter approval", async () => {
  const data = library();
  data.chapterSplits.push({ playlistId: "src", status: "pending" });
  await assert.rejects(appendClasses(fakeDb(data), "dst", ["2"]), /pending chapter review/);
  assert.equal(data.classes[1].playlistId, "src");
});

test("a later sync does not bring moved videos back", () => {
  assert.deepEqual(excludeMoved([{ ytId: "x" }, { ytId: "y" }], [{ ytId: "y" }]), [{ ytId: "x" }]);
});

test("the Classes page has one sync action and the append action (source check)", () => {
  const source = readFileSync(new URL("../components/admin/AdminClasses.js", import.meta.url), "utf8");
  for (const gone of ["Import 50 Videos", "Load More Playlists", "Load More Imported Videos"]) assert.ok(!source.includes(gone), gone);
  for (const kept of ["Sync from YouTube", "Add to Existing Playlist", "/api/admin/playlist-append"]) assert.ok(source.includes(kept), kept);
});
