async function api(path, params) {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) throw new Error("YOUTUBE_API_KEY is missing. Add it to .env.local and your Vercel environment variables.");
  const u = new URL(`https://www.googleapis.com/youtube/v3/${path}`);
  Object.entries({ ...params, key }).forEach(([k, v]) => v && u.searchParams.set(k, v));
  const r = await fetch(u, { cache: "no-store" }), j = await r.json();
  if (!r.ok) throw new Error(j.error?.message || "YouTube API error");
  return j;
}
export const playlistIdFrom = (s = "") => (String(s).match(/[?&]list=([\w-]+)/) || String(s).trim().match(/^((?:PL|UU|OL|FL|LL)[\w-]{10,})$/) || [])[1] || "";
export function playlistVideoUpserts(playlistId, videos, now = Date.now()) {
  return videos.map((video, index) => ({
    updateOne: {
      filter: { playlistId, ytId: video.ytId },
      update: {
        $setOnInsert: {
          title: video.title,
          playlistId,
          ytId: video.ytId,
          description: "",
          tags: "",
          notePdfUrl: "",
          infographicUrls: [],
          order: video.position + 1,
          sourcePosition: video.position,
          views: video.views,
          duration: video.duration,
          statsAt: now,
          status: "published",
          source: "youtube-playlist-import",
          createdAt: new Date(now + index),
        },
      },
      upsert: true,
    },
  }));
}

export async function playlistVideos(pid) {
  const out = []; let token = "";
  do {
    const j = await api("playlistItems", { part: "snippet,status", playlistId: pid, maxResults: 50, pageToken: token });
    for (const it of j.items || []) {
      const id = it.snippet?.resourceId?.videoId, t = it.snippet?.title;
      if (!id || it.status?.privacyStatus === "private" || t === "Private video" || t === "Deleted video") continue;
      out.push({ ytId: id, title: t, position: Number(it.snippet?.position) || 0 });
    }
    token = j.nextPageToken || "";
  } while (token);
  const stats = await videoStats(out.map((video) => video.ytId));
  return out
    .filter((video) => stats[video.ytId])
    .map((video) => ({ ...video, duration: stats[video.ytId].duration, views: stats[video.ytId].views }));
}
const secs = (iso = "") => { const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/) || []; return (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0); };
export async function videoStats(ids) {
  const out = {};
  for (let i = 0; i < ids.length; i += 50) {
    const j = await api("videos", { part: "statistics,contentDetails", id: ids.slice(i, i + 50).join(",") });
    for (const v of j.items || []) out[v.id] = { views: Number(v.statistics?.viewCount) || 0, duration: secs(v.contentDetails?.duration) };
  }
  return out;
}
export async function channelSubs(url) {
  const u = String(url || ""), c = u.match(/youtube\.com\/channel\/(UC[\w-]+)/), h = u.match(/youtube\.com\/@([^/?#]+)/), n = u.match(/youtube\.com\/user\/([^/?#]+)/);
  const p = c ? { id: c[1] } : h ? { forHandle: decodeURIComponent(h[1]) } : n ? { forUsername: n[1] } : null;
  if (!p) return null;
  const s = (await api("channels", { part: "statistics", ...p })).items?.[0]?.statistics;
  return !s || s.hiddenSubscriberCount ? null : Number(s.subscriberCount) || 0;
}
