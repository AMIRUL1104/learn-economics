import assert from "node:assert/strict";
import test from "node:test";
import { playlistIdFrom, playlistVideos, playlistVideoUpserts } from "../lib/youtube.mjs";

function item(videoId, position, title = `Video ${position}`, privacyStatus = "public") {
  return {
    snippet: { resourceId: { videoId }, title, position },
    status: { privacyStatus },
  };
}

test("playlist IDs parse from URL and raw ID", () => {
  assert.equal(playlistIdFrom("https://www.youtube.com/playlist?list=PLabcdefghij"), "PLabcdefghij");
  assert.equal(playlistIdFrom("PLabcdefghij"), "PLabcdefghij");
  assert.equal(playlistIdFrom("not-a-playlist"), "");
});

test("manual playlist importer follows all pages and retains available short videos", async (t) => {
  const oldKey = process.env.YOUTUBE_API_KEY;
  process.env.YOUTUBE_API_KEY = "test-key";
  t.after(() => {
    if (oldKey === undefined) delete process.env.YOUTUBE_API_KEY;
    else process.env.YOUTUBE_API_KEY = oldKey;
  });
  const playlistCalls = [];
  const videoCalls = [];
  const firstPage = Array.from({ length: 50 }, (_, index) => item(`video${String(index).padStart(6, "0")}`, index));
  const secondPage = [
    item("video-short1", 50),
    item("video-private", 51, "Private video", "private"),
    item("video-deleted", 52, "Deleted video"),
    item("video-missing", 53),
  ];
  t.mock.method(globalThis, "fetch", async (input) => {
    const url = new URL(input);
    if (url.pathname.endsWith("/playlistItems")) {
      const token = url.searchParams.get("pageToken") || "";
      playlistCalls.push(token);
      return Response.json({ items: token ? secondPage : firstPage, ...(token ? {} : { nextPageToken: "page-2" }) });
    }
    if (url.pathname.endsWith("/videos")) {
      const ids = url.searchParams.get("id").split(",");
      videoCalls.push(ids);
      return Response.json({
        items: ids.filter((id) => id !== "video-missing").map((id) => ({
          id,
          statistics: { viewCount: "42" },
          contentDetails: { duration: id === "video000000" || id === "video-short1" ? "PT2M" : "PT8M" },
        })),
      });
    }
    throw new Error(`Unexpected YouTube endpoint: ${url.pathname}`);
  });

  const videos = await playlistVideos("PLabcdefghij");
  assert.deepEqual(playlistCalls, ["", "page-2"]);
  assert.equal(videoCalls.length, 2);
  assert.equal(videos.length, 51);
  assert.equal(videos[0].duration, 120);
  assert.equal(videos[50].ytId, "video-short1");
  assert.equal(videos[50].position, 50);
  assert.ok(!videos.some((video) => ["video-private", "video-deleted", "video-missing"].includes(video.ytId)));
});

test("playlist imports use pair-keyed idempotent upserts and preserve source position", () => {
  const [operation] = playlistVideoUpserts("mongo-playlist", [{
    ytId: "youtube-video",
    title: "Lecture 1",
    position: 7,
    views: 10,
    duration: 123,
  }], 1000);
  assert.deepEqual(operation.updateOne.filter, { playlistId: "mongo-playlist", ytId: "youtube-video" });
  assert.equal(operation.updateOne.upsert, true);
  assert.equal(operation.updateOne.update.$setOnInsert.sourcePosition, 7);
  assert.equal(operation.updateOne.update.$setOnInsert.order, 8);
  assert.equal(operation.updateOne.update.$setOnInsert.duration, 123);
});
