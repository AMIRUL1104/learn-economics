import assert from "node:assert/strict";
import test from "node:test";
import {
  canonicalChapterTitle,
  groupDiscoveryCandidates,
  sanitizeDiscoveryDescription,
  selectDiscoveryCandidates,
} from "../lib/discovery-rules.mjs";

const subject = { id: "subject-1", name: "Economics" };

function candidate({
  videoId,
  title,
  chapter,
  lecture,
  sourceType = "search",
  playlistId = "",
  subjectId = "subject-1",
  teacherId = "teacher-1",
  language = "বাংলা",
  position = 0,
}) {
  const sourceMemberships = playlistId ? [{ playlistId, sourceType, position }] : [];
  return {
    video: {
      videoId,
      title,
      channelId: "channel-1",
      channelTitle: "Channel",
      playlistId,
      sourcePlaylistId: sourceType === "seed-playlist" ? playlistId : "",
      sourceType,
      sourceMemberships,
      position,
      publishedAt: `2026-01-${String(Math.min(position + 1, 28)).padStart(2, "0")}T00:00:00Z`,
    },
    classification: { subjectId, language, lectureNumber: lecture },
    proposal: { existingTeacherId: teacherId, name: "Teacher" },
    canonicalChapter: chapter,
    playlistDescription: "",
    relatedPlaylist: null,
    proposalClass: { ytId: videoId, title, lectureNumber: lecture, order: position + 1 },
  };
}

test("chapter normalization removes lecture and part numbers without merging different topics", () => {
  assert.equal(canonicalChapterTitle("Lecture 2: Demand and Supply"), "Demand and Supply");
  assert.equal(canonicalChapterTitle("Part 1 — Demand and Supply"), "Demand and Supply");
  assert.notEqual(canonicalChapterTitle("Lecture 1"), canonicalChapterTitle("Lecture 2"));
  assert.notEqual(canonicalChapterTitle("Demand"), canonicalChapterTitle("Supply"));
});

test("one explicit chapter playlist groups its lectures and orders by lecture number", () => {
  const rows = [
    candidate({ videoId: "video-2", title: "Demand Lecture 2", chapter: "Lecture 2: Demand", lecture: 2, sourceType: "seed-playlist", playlistId: "PLchapter", position: 0 }),
    candidate({ videoId: "video-1", title: "Demand Lecture 1", chapter: "Part 1: Demand", lecture: 1, sourceType: "seed-playlist", playlistId: "PLchapter", position: 1 }),
  ];
  const [group] = groupDiscoveryCandidates(rows, [subject]);
  assert.equal(group.classes.length, 2);
  assert.equal(group.title, "Demand");
  assert.equal(group.sourcePlaylistId, "PLchapter");
  assert.deepEqual(group.classes.map((item) => item.video.videoId), ["video-1", "video-2"]);
  assert.deepEqual(group.classes.map((item) => item.order), [1, 2]);
});

test("a large subject playlist splits distinct canonical chapters", () => {
  const rows = [
    candidate({ videoId: "demand-1", title: "Demand Lecture 1", chapter: "Demand", lecture: 1, sourceType: "seed-playlist", playlistId: "PLsubject", position: 0 }),
    candidate({ videoId: "demand-2", title: "Demand Lecture 2", chapter: "Demand", lecture: 2, sourceType: "seed-playlist", playlistId: "PLsubject", position: 1 }),
    candidate({ videoId: "supply-1", title: "Supply Lecture 1", chapter: "Supply", lecture: 1, sourceType: "seed-playlist", playlistId: "PLsubject", position: 2 }),
    candidate({ videoId: "supply-2", title: "Supply Lecture 2", chapter: "Supply", lecture: 2, sourceType: "seed-playlist", playlistId: "PLsubject", position: 3 }),
  ];
  const groups = groupDiscoveryCandidates(rows, [subject]);
  assert.equal(groups.length, 2);
  assert.deepEqual(groups.map((group) => group.title).sort(), ["Demand", "Supply"]);
  assert.deepEqual(groups.map((group) => group.classes.length).sort(), [2, 2]);
});

test("uploads provenance does not turn a channel uploads list into one group", () => {
  const rows = [
    candidate({ videoId: "demand-1", title: "Demand 1", chapter: "Demand", lecture: 1, sourceType: "channel-uploads", playlistId: "UUchannel", position: 1 }),
    candidate({ videoId: "demand-2", title: "Demand 2", chapter: "Demand", lecture: 2, sourceType: "channel-uploads", playlistId: "UUchannel", position: 2 }),
    candidate({ videoId: "supply-1", title: "Supply 1", chapter: "Supply", lecture: 1, sourceType: "channel-uploads", playlistId: "UUchannel", position: 3 }),
    candidate({ videoId: "supply-2", title: "Supply 2", chapter: "Supply", lecture: 2, sourceType: "channel-uploads", playlistId: "UUchannel", position: 4 }),
  ];
  const groups = groupDiscoveryCandidates(rows, [subject]);
  assert.equal(groups.length, 2);
  assert.ok(groups.every((group) => !group.sourcePlaylistId));
});

test("explicit playlists are selected as a unit under the remaining daily target", () => {
  const videos = ["one", "two", "three"].map((videoId, position) => ({
    videoId,
    sourceMemberships: [{ playlistId: "PLchapter", sourceType: "seed-playlist", position }],
  }));
  const settings = { seedPlaylists: ["https://www.youtube.com/playlist?list=PLchapter"] };
  const parseId = (value) => String(value).match(/[?&]list=([\w-]+)/)?.[1] || value;
  assert.deepEqual(selectDiscoveryCandidates(videos, settings, new Map(), "run-1", 2, parseId), []);
  assert.equal(selectDiscoveryCandidates(videos, settings, new Map(), "run-1", 3, parseId).length, 3);
});

test("playlist-less groups remain separated by subject, teacher, and language", () => {
  const rows = [
    candidate({ videoId: "a1", title: "Demand 1", chapter: "Demand", lecture: 1 }),
    candidate({ videoId: "a2", title: "Demand 2", chapter: "Demand", lecture: 2 }),
    candidate({ videoId: "b1", title: "Demand 1", chapter: "Demand", lecture: 1, subjectId: "subject-2" }),
    candidate({ videoId: "b2", title: "Demand 2", chapter: "Demand", lecture: 2, subjectId: "subject-2" }),
    candidate({ videoId: "c1", title: "Demand 1", chapter: "Demand", lecture: 1, teacherId: "teacher-2" }),
    candidate({ videoId: "c2", title: "Demand 2", chapter: "Demand", lecture: 2, teacherId: "teacher-2" }),
    candidate({ videoId: "d1", title: "Demand 1", chapter: "Demand", lecture: 1, language: "English" }),
    candidate({ videoId: "d2", title: "Demand 2", chapter: "Demand", lecture: 2, language: "English" }),
  ];
  const groups = groupDiscoveryCandidates(rows, [subject]);
  assert.equal(groups.length, 4);
  assert.deepEqual(groups.map((group) => group.classes.length), [2, 2, 2, 2]);
});

test("topic descriptions drop promo lines and links", () => {
  assert.equal(
    sanitizeDiscoveryDescription("Demand curves explain price and quantity.\nEnroll now for a discount.\nhttps://example.com"),
    "Demand curves explain price and quantity.",
  );
  assert.equal(sanitizeDiscoveryDescription("Register now for a course fee discount."), "");
});
