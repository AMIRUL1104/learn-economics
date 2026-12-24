import test from "node:test";
import assert from "node:assert/strict";
import { CATALOG } from "../lib/subject-catalog.mjs";
import { parseSeedArgs, planSubjectSeed, runSeed } from "../lib/subject-seed.mjs";
import { buildStats } from "../lib/admin-stats.mjs";

// In-memory repository: no database is involved anywhere in this file.
function memoryRepo(subjects = []) {
  const writes = [];
  return {
    subjects, writes,
    listSubjects: async () => structuredClone(subjects),
    updateSubject: async (id, set) => { writes.push("update"); Object.assign(subjects.find((s) => s._id === id), set); },
    insertSubjectIfMissing: async (doc) => {
      writes.push("insert");
      if (!subjects.some((s) => doc.code ? s.code === doc.code : s.name === doc.name)) subjects.push({ _id: `n${subjects.length}`, ...doc });
    },
    refreshPendingSnapshots: async () => writes.push("snapshot"),
  };
}

test("catalog has 40 courses with unique names and codes, and no image fields", () => {
  assert.equal(CATALOG.length, 40);
  assert.equal(new Set(CATALOG.map((c) => c.name)).size, 40);
  const coded = CATALOG.filter((c) => c.code);
  assert.equal(new Set(coded.map((c) => c.code)).size, coded.length);
  for (const doc of planSubjectSeed([]).create) assert.ok(!["imageUrl", "image", "thumbnail", "coverUrl"].some((k) => k in doc));
});

test("dry run is the default and writes nothing", async () => {
  const repo = memoryRepo();
  const report = await runSeed(repo);
  assert.equal(report.create.length, 40);
  assert.equal(report.after.total, 40);
  assert.deepEqual(repo.writes, []);
});

test("applying twice creates no duplicates", async () => {
  const repo = memoryRepo();
  await runSeed(repo, { apply: true });
  const second = await runSeed(repo, { apply: true });
  assert.equal(repo.subjects.length, 40);
  assert.equal(second.create.length + second.update.length, 0);
});

test("unambiguous records are repaired while ids and images stay", async () => {
  const repo = memoryRepo([{ _id: "old", name: "  public   finance ", slug: "Public Finance", academicYear: "All", imageUrl: "keep.png" }]);
  await runSeed(repo, { apply: true });
  const subject = repo.subjects.find((s) => s._id === "old");
  assert.deepEqual(
    [subject.name, subject.slug, subject.code, subject.academicYear, subject.imageUrl],
    ["Public Finance", "public-finance", "232211", "Honours 3rd Year", "keep.png"],
  );
  assert.equal(repo.subjects.length, 40);
});

test("duplicates, near matches and year conflicts are reported, not changed", () => {
  const existing = [
    { _id: "1", name: "Public Finance", slug: "a", academicYear: "All" },
    { _id: "2", name: "public finance", slug: "b", academicYear: "All" },
    { _id: "3", name: "Microeconomics", slug: "micro", academicYear: "All" },
    { _id: "4", name: "Urban Economics", slug: "urban", academicYear: "Masters" },
  ];
  const plan = planSubjectSeed(existing);
  const created = plan.create.map((d) => d.name);
  for (const name of ["Public Finance", "Microeconomics-I", "Microeconomics-II", "Urban Economics"]) assert.ok(!created.includes(name), name);
  assert.ok(plan.update.every((u) => !["1", "2", "3"].includes(u.id)));
  assert.equal(plan.update.find((u) => u.id === "4").set.academicYear, undefined);
  assert.ok(plan.review.some((r) => r.reason.startsWith("Duplicate records")));
});

test("writing needs the matching database name", () => {
  assert.equal(parseSeedArgs([], "db").apply, false);
  assert.throws(() => parseSeedArgs(["--apply"], "db"), /Refusing/);
  assert.throws(() => parseSeedArgs(["--apply", "--confirm=other"], "db"), /Refusing/);
  assert.equal(parseSeedArgs(["--apply", "--confirm=db"], "db").apply, true);
});

test("overview stats attribute videos and list missing thumbnails", () => {
  const stats = buildStats({
    subjects: [{ _id: "s1", name: "Micro", academicYear: "Masters" }, { _id: "s2", name: "Macro", imageUrl: "x" }],
    playlists: [{ _id: "p1", subjectId: "s1" }, { _id: "p2", subjectId: "gone" }],
    classGroups: [{ _id: { playlistId: "p1" }, count: 3 }, { _id: { playlistId: "p1", subjectId: "s2" }, count: 1 }, { _id: { playlistId: "p2" }, count: 2 }],
    staging: [{ _id: "pending", count: 4 }],
  });
  assert.deepEqual(stats.videosPerSubject.map((r) => [r.id, r.value]), [["s1", 3], ["none", 2], ["s2", 1]]);
  assert.deepEqual(stats.discovery, { pending: 4, approved: 0 });
  assert.deepEqual(stats.missingThumbnails.map((s) => s.name), ["Micro"]);
});
