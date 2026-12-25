import { test } from "node:test";
import assert from "node:assert/strict";
import { filterByYearSubject, groupSubjects, interleaveFeed, paginate, sourceKey, visibleChannels } from "../lib/public-browse.mjs";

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

test("year and subject filters", () => {
  const subjects = [{ id: "m", name: "Micro", academicYear: "Masters" }, { id: "h", name: "Macro", academicYear: "Honours 1st Year" }];
  const rows = subjects.map((s) => ({ subjectId: s.id, subject: s }));
  assert.deepEqual(filterByYearSubject(rows, subjects, { year: "Masters" }).options.map((o) => o.id), ["m"]);
  assert.equal(filterByYearSubject(rows, subjects, { year: "Masters", subject: "h" }).subject, "");
  assert.equal(filterByYearSubject(rows, subjects).options.length, 2);
});

test("subjects group by year with Coming Soon last", () => {
  const out = groupSubjects([{ id: 1, academicYear: "Masters", playlistCount: 0 }, { id: 2, academicYear: "Masters", playlistCount: 2 }, { id: 3, academicYear: "Honours 1st Year" }]);
  assert.deepEqual(out.map((g) => [g.year, g.subjects.map((s) => s.id)]), [["Honours 1st Year", [3]], ["Masters", [2, 1]]]);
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
