import { test } from "node:test";
import assert from "node:assert/strict";
import { filterChannelPlaylists, interleaveFeed, paginate, sourceKey, visibleChannels } from "../lib/public-browse.mjs";

test("210 channels page at 28, limit is capped at 30", () => {
  const rows = Array.from({ length: 210 }, (_, i) => i);
  assert.deepEqual([paginate(rows).items.length, paginate(rows).pages], [28, 8]);
  assert.equal(paginate(rows, 8).items.length, 14);
  assert.equal(paginate(rows, 999).page, 8);
  assert.equal(paginate(rows, 1, 500).items.length, 30);
});

test("channels without published videos are excluded", () => {
  const out = visibleChannels([{ id: "a" }, { id: "b" }, { id: "c" }], [{ channel: { id: "a" }, count: 3 }, { channel: { id: "b" }, count: 0 }]);
  assert.deepEqual(out, [{ id: "a", playlists: 1 }]);
});

test("year and chapter filters", () => {
  const p = (title, academicYear) => ({ title, subject: { academicYear } });
  const rows = [p("Demand", "Masters"), p("Supply", "Honours 1st Year"), p("Basics", "All")];
  assert.deepEqual(filterChannelPlaylists(rows, { year: "Masters" }).chapters, ["Basics", "Demand"]);
  assert.equal(filterChannelPlaylists(rows, { year: "Masters", chapter: "Supply" }).chapter, "");
});

test("feed never repeats a source back to back while others remain", () => {
  const make = (channel, n) => Array.from({ length: n }, (_, i) => ({ id: `${channel}${i}`, playlistId: `${channel}-p`, channel: { id: channel }, order: i }));
  for (const sizes of [[10, 6, 5], [20, 2, 1], [5, 5, 5, 5]]) {
    const items = sizes.flatMap((n, i) => make(`c${i}`, n));
    const out = interleaveFeed(items);
    assert.equal(new Set(out.map((x) => x.id)).size, items.length);
    const rest = sizes.reduce((a, b) => a + b) - Math.max(...sizes);
    // Only an outnumbering channel's surplus may run together, at the very end.
    const checked = Math.max(...sizes) > rest + 1 ? rest * 2 : items.length;
    for (let i = 1; i < checked; i++) assert.notEqual(sourceKey(out[i]), sourceKey(out[i - 1]), `${sizes} at ${i}`);
  }
});
