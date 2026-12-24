import test from "node:test";
import assert from "node:assert/strict";
import { channelCards, parseChannelRef, runChannelSeed, titlesMatch, youtubeLookup } from "../lib/channels.mjs";

const id = (letter) => `UC${letter.repeat(22)}`;
const channels = { "@econ": { channelId: id("a"), title: "Econ Academy", handle: "@econ" }, "@other": { channelId: id("b"), title: "Cooking Daily", handle: "@other" } };

// Fake repository and YouTube lookup: no database or network is involved.
function fakes(existingIds = []) {
  const written = [];
  return {
    written,
    repo: {
      channelIds: async () => [...existingIds, ...written.map((doc) => doc.channelId)],
      teacherIds: async () => ["t1"],
      ensureIndex: async () => {},
      insertIfMissing: async (doc) => { written.push(doc); return 1; },
    },
    lookup: {
      channel: async (ref) => Object.values(channels).find((c) => c.channelId === ref.id || c.handle === ref.forHandle) || null,
      playlistCount: async () => 12,
    },
  };
}
const rows = [
  { handle: "@econ", title: "Econ Academy", teacherId: "t1", tags: ["honours", "honours"] },
  { handle: "@other", title: "Economics Haven" },
  { handle: "@ghost", title: "Ghost" },
  { channelId: id("a"), title: "Econ Academy" },
  { title: "Only a name" },
];

test("only supported references are accepted", () => {
  assert.deepEqual(parseChannelRef(`https://www.youtube.com/channel/${id("a")}/videos`), { id: id("a") });
  assert.deepEqual(parseChannelRef("https://youtube.com/@econ?si=1"), { forHandle: "@econ" });
  assert.deepEqual(parseChannelRef("youtube.com/user/oldname"), { forUsername: "oldname" });
  for (const bad of ["Econ Academy", "https://youtube.com/c/econ", "https://example.com/@econ", ""]) assert.equal(parseChannelRef(bad), null);
});

test("title comparison is strict, including Bengali", () => {
  assert.ok(titlesMatch("econ academy", "Econ-Academy"));
  assert.ok(titlesMatch("অর্থনীতি পাঠশালা", "অর্থনীতি পাঠশালা"));
  assert.ok(!titlesMatch("Economics", "Economics Cooking Vlogs"));
});

test("dry run labels every row and writes nothing", async () => {
  const { repo, lookup, written } = fakes();
  const report = await runChannelSeed(repo, lookup, rows);
  assert.deepEqual(report.results.map((r) => r.status), ["ok", "mismatch", "not found", "duplicate", "not found"]);
  assert.equal(written.length, 0);
});

test("apply writes only ok rows and a re-run adds nothing", async () => {
  const { repo, lookup, written } = fakes();
  assert.equal((await runChannelSeed(repo, lookup, rows, { apply: true })).inserted, 1);
  assert.deepEqual([written[0].channelId, written[0].teacherId, written[0].tags, written[0].playlistCount, written[0].lastScannedAt], [id("a"), "t1", ["honours"], 12, null]);
  assert.equal((await runChannelSeed(repo, lookup, rows, { apply: true })).inserted, 0);
});

test("a quota or key error stops the run instead of reporting not found", async () => {
  const lookup = youtubeLookup("k", async () => ({ ok: false, status: 403, json: async () => ({ error: { message: "quotaExceeded" } }) }));
  await assert.rejects(runChannelSeed(fakes().repo, lookup, rows), /quotaExceeded/);
});

test("channel cards join teacher names and imported counts", () => {
  const [card] = channelCards([{ channelId: id("a"), title: "Econ", teacherId: "t1" }], [{ _id: "t1", name: "Rahim" }], new Map([[id("a"), 3]]));
  assert.deepEqual([card.teacher, card.imported, card.lastScanned, card.playlistCount], ["Rahim", 3, "", null]);
});
