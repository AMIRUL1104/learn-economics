import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanupAsset, publicIdFromUrl } from "../lib/asset-cleanup.mjs";
import { auditSubjects } from "../lib/subject-audit.mjs";
import { CATALOG } from "../lib/subject-catalog.mjs";
import { BN_NAMES } from "../lib/subject-names-bn.mjs";
import { channelStats } from "../lib/admin-stats.mjs";
import { GUIDE } from "../lib/admin-guide.mjs";

const url = "https://res.cloudinary.com/demo/image/upload/v17/learn/subjects/abc.png";

test("thumbnail cleanup deletes only unreferenced assets of this cloud", async () => {
  assert.equal(publicIdFromUrl(url, "demo"), "learn/subjects/abc");
  assert.equal(publicIdFromUrl(url, "other"), "");
  const deleted = [];
  const deps = (used, result = "ok") => ({ cloudName: "demo", isReferenced: async () => used, destroy: async (id) => { deleted.push(id); return { result }; } });
  await cleanupAsset(url, deps(true));
  assert.equal(deleted.length, 0);
  assert.equal(await cleanupAsset(url, deps(false, "not found")), "");
  assert.match(await cleanupAsset(url, deps(false, "error")), /could not be deleted/);
});

test("audit fills only empty fields and every catalog course has a Bangla name", () => {
  assert.ok(CATALOG.every((e) => BN_NAMES[e.name]));
  const report = auditSubjects([{ _id: 1, name: "Public Finance" }, { _id: 2, name: "Econometrics", nameBn: "অর্থমিতি", code: "12" }, { _id: 3, name: "Custom" }], { 3: { nameBn: "কাস্টম", code: "bad" } });
  assert.deepEqual(report.changes.map((c) => c.set), [{ nameBn: "সরকারি অর্থব্যবস্থা", code: "232211" }, { nameBn: "কাস্টম" }]);
  assert.ok(report.rows.find((r) => r.id === "2").issues.includes("invalid course code"));
});

test("channel video counts include chapter-split playlists", () => {
  const out = channelStats({ channels: [{ channelId: "UC", title: "A" }, { channelId: "UD", title: "B" }], playlists: [{ _id: "p1", sourceChannelId: "UC" }, { _id: "p2", chapterSplitKey: "s:c2" }], splits: [{ _id: "s", playlistId: "p1" }], classGroups: [{ _id: { playlistId: "p1" }, count: 2 }, { _id: { playlistId: "p2" }, count: 3 }] });
  assert.deepEqual([out.totalChannels, out.channelVideos, out.videosPerChannel[0].value], [2, 5, 5]);
});

test("guide has matching English and Bangla sections", () => {
  assert.deepEqual(GUIDE.en.sections.map((s) => [s.id, s.points.length > 0]), GUIDE.bn.sections.map((s) => [s.id, s.points.length > 0]));
});
