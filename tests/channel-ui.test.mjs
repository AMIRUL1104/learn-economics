import test from "node:test";
import assert from "node:assert/strict";
import { fakeDb } from "./fake-db.mjs";
import { attachChannels, filterChannels, formatDate, nextWork, summarizeItems, validateChannelJson } from "../lib/channel-ui.mjs";
import { findOverlaps, patchItem, publishItem, queueItems } from "../lib/channel-import.mjs";

test("dates are explicit and use Bangladesh time", () => {
  assert.equal(formatDate("2026-12-11T20:00:00Z"), "12 December 2026");
  assert.equal(formatDate(""), "");
});

test("channel JSON is validated before saving", () => {
  assert.match(validateChannelJson("{").errors[0], /Invalid JSON/);
  assert.equal(validateChannelJson('{"handle":"@econ","title":"Econ"}').rows.length, 1);
  const bad = validateChannelJson('[{"handle":"@Econ","title":"E"},{"title":"x"},{"handle":"@new"}]', [{ handle: "@econ" }]);
  assert.deepEqual(bad.rows, []);
  for (const pattern of [/already added/, /needs a valid/, /"title" is required/]) assert.ok(bad.errors.some((e) => pattern.test(e)), String(pattern));
});

test("channels search by name or tag and sort", () => {
  const cards = [{ title: "B", handle: "", tags: ["hsc"], imported: 2, lastScanned: "" }, { title: "A", handle: "", tags: [], imported: 1, lastScanned: "2026-01-01" }];
  assert.deepEqual(filterChannels(cards).map((c) => c.title), ["A", "B"]);
  assert.deepEqual(filterChannels(cards, "", "imported").map((c) => c.title), ["B", "A"]);
  assert.deepEqual(filterChannels(cards, "HSC").map((c) => c.title), ["B"]);
});

test("progress and report summaries", () => {
  const items = [{ title: "One", status: "queued", subjectId: "s", stats: { total: 4, overlaps: 1 } }, { title: "Two", status: "failed", error: "x" }];
  assert.deepEqual([nextWork(items).stage, nextWork(items).title], ["group", "One"]);
  const report = summarizeItems(items, { found: 2 });
  assert.deepEqual(report.errors, ["Two: x"]);
  assert.equal(Object.fromEntries(report.rows)["Videos staged"], 4);
});

test("Review Later keeps work, is not processed or published, and can return", async () => {
  const item = { _id: "i1", status: "review", subjectId: "s1", chapters: [{ key: "c1", title: "T" }], videos: [{ ytId: "v1" }], ytListId: "PL1" };
  const db = fakeDb({ channelImportItems: [item] });
  await patchItem(db, "i1", { later: true });
  assert.equal(db.data.channelImportItems[0].status, "review_later");
  assert.equal(await queueItems(db, ["i1"]), 0);
  await assert.rejects(publishItem(db, "i1"));
  assert.equal((await findOverlaps(db, ["v1"])).size, 0);
  await patchItem(db, "i1", { restore: true });
  assert.deepEqual([db.data.channelImportItems[0].status, db.data.channelImportItems[0].chapters.length], ["review", 1]);
});

test("extra chapter playlists inherit the source channel", () => {
  const [, child] = attachChannels(
    [{ id: "p1", sourceChannelId: "UC1" }, { id: "p2", chapterSplitKey: "s1:c2" }],
    [{ channelId: "UC1", title: "Econ" }], [{ id: "s1", playlistId: "p1" }],
  );
  assert.equal(child.channel.name, "Econ");
});
