const YOUTUBE_API = "https://www.googleapis.com/youtube/v3";
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function request(path, params, budget, attempt = 0) {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) throw new Error("YOUTUBE_API_KEY is missing.");
  const cost = path === "search" ? 100 : 1;
  if (budget.used + cost > budget.limit) {
    throw new Error(`YouTube daily discovery quota budget (${budget.limit} units) would be exceeded.`);
  }
  await budget.reserve(cost);
  budget.used += cost;
  const url = new URL(`${YOUTUBE_API}/${path}`);
  Object.entries({ ...params, key }).forEach(([name, value]) => {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(name, value);
  });
  let response;
  try {
    response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(25000) });
  } catch (error) {
    if (attempt < 2) {
      await wait(500 * (attempt + 1));
      return request(path, params, budget, attempt + 1);
    }
    throw new Error(`YouTube request failed: ${error.message}`);
  }
  const body = await response.json();
  if (!response.ok) {
    const reason = body.error?.errors?.[0]?.reason;
    if ((response.status === 429 || response.status >= 500) && attempt < 2) {
      await wait(500 * (attempt + 1));
      return request(path, params, budget, attempt + 1);
    }
    throw new Error(body.error?.message || `YouTube request failed (${response.status}${reason ? `: ${reason}` : ""})`);
  }
  return body;
}

export function playlistIdFromInput(value = "") {
  return String(value).match(/[?&]list=([\w-]+)/)?.[1]
    || String(value).trim().match(/^((?:PL|UU|OL|FL|LL)[\w-]{10,})$/)?.[1]
    || "";
}

function channelIdFromInput(value = "") {
  return String(value).match(/(?:youtube\.com\/channel\/)?(UC[\w-]{20,})/)?.[1] || "";
}

function secondsFromIso(value = "") {
  const match = String(value).match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  return match ? (+match[1] || 0) * 3600 + (+match[2] || 0) * 60 + (+match[3] || 0) : 0;
}

async function playlistItems(playlistId, sourceKey, sourceType, budget) {
  const result = [];
  let pageToken = "";
  do {
    const body = await request("playlistItems", {
      part: "snippet,status",
      playlistId,
      maxResults: 50,
      pageToken,
    }, budget);
    for (const item of body.items || []) {
      const videoId = item.snippet?.resourceId?.videoId;
      if (!videoId || item.status?.privacyStatus === "private") continue;
      result.push({
        videoId,
        title: item.snippet?.title || "",
        description: item.snippet?.description || "",
        channelId: item.snippet?.channelId || "",
        channelTitle: item.snippet?.channelTitle || "",
        playlistId,
        position: Number(item.snippet?.position) || 0,
        thumbnails: item.snippet?.thumbnails || {},
        sourceKey,
        sourceType,
      });
    }
    pageToken = body.nextPageToken || "";
  } while (pageToken);
  return result;
}

async function fetchVideoDetails(candidates, budget) {
  const details = new Map();
  for (let offset = 0; offset < candidates.length; offset += 50) {
    const ids = candidates.slice(offset, offset + 50).map((item) => item.videoId);
    const body = await request("videos", { part: "snippet,contentDetails,status", id: ids.join(",") }, budget);
    for (const video of body.items || []) {
      details.set(video.id, {
        title: video.snippet?.title || "",
        description: String(video.snippet?.description || "").slice(0, 1200),
        channelId: video.snippet?.channelId || "",
        channelTitle: video.snippet?.channelTitle || "",
        durationSeconds: secondsFromIso(video.contentDetails?.duration),
        publishedAt: video.snippet?.publishedAt || "",
        embeddable: Boolean(video.status?.embeddable),
        privacyStatus: video.status?.privacyStatus || "unknown",
        thumbnails: video.snippet?.thumbnails || {},
        defaultAudioLanguage: video.snippet?.defaultAudioLanguage || "",
        defaultLanguage: video.snippet?.defaultLanguage || "",
        tags: Array.isArray(video.snippet?.tags) ? video.snippet.tags.slice(0, 30) : [],
      });
    }
  }
  return details;
}

async function fetchChannels(channelIds, budget) {
  const channels = new Map();
  const unique = [...new Set(channelIds.filter(Boolean))];
  for (let offset = 0; offset < unique.length; offset += 50) {
    const body = await request("channels", {
      part: "snippet,contentDetails",
      id: unique.slice(offset, offset + 50).join(","),
    }, budget);
    for (const channel of body.items || []) {
      const snippet = channel.snippet || {};
      const handle = snippet.customUrl || "";
      channels.set(channel.id, {
        channelId: channel.id,
        title: snippet.title || "",
        description: String(snippet.description || "").slice(0, 2000),
        channelUrl: handle
          ? `https://www.youtube.com/${handle.replace(/^@?/, "@")}`
          : `https://www.youtube.com/channel/${channel.id}`,
        thumbnails: snippet.thumbnails || {},
        uploadsPlaylistId: channel.contentDetails?.relatedPlaylists?.uploads || "",
      });
    }
  }
  return channels;
}

export async function fetchDiscoveryVideos(settings, quota = {}) {
  const budget = {
    used: 0,
    limit: Number(settings.dailyQuotaBudget) || 8000,
    reserve: quota.reserve || (async () => {}),
  };
  const candidates = new Map();
  const add = (video) => {
    const previous = candidates.get(video.videoId);
    const membership = video.playlistId ? {
      playlistId: video.playlistId,
      sourceType: video.sourceType,
      position: Number(video.position) || 0,
    } : null;
    if (!previous) {
      candidates.set(video.videoId, {
        ...video,
        sourceMemberships: membership ? [membership] : [],
      });
      return;
    }

    const memberships = [...(previous.sourceMemberships || [])];
    if (membership && !memberships.some((item) =>
      item.playlistId === membership.playlistId && item.sourceType === membership.sourceType
    )) memberships.push(membership);
    const preferred = memberships.find((item) => item.sourceType === "seed-playlist")
      || memberships.find((item) => item.sourceType === "channel-uploads");
    candidates.set(video.videoId, {
      ...previous,
      ...(preferred ? {
        playlistId: preferred.playlistId,
        sourcePlaylistId: preferred.playlistId,
        position: preferred.position,
        sourcePlaylistPosition: preferred.position,
        sourceType: preferred.sourceType,
      } : {}),
      sourceMemberships: memberships,
    });
  };
  const playlistSeeds = settings.seedPlaylists || [];
  const channelSeeds = settings.seedChannels || [];
  const querySeeds = settings.seedQueries || [];
  const expandedPlaylistIds = new Set();

  for (const seed of playlistSeeds) {
    const playlistId = playlistIdFromInput(seed);
    if (!playlistId || expandedPlaylistIds.has(playlistId)) continue;
    expandedPlaylistIds.add(playlistId);
    const sourceType = playlistId.startsWith("UU") ? "channel-uploads" : "seed-playlist";
    for (const video of await playlistItems(playlistId, `playlist:${playlistId}`, sourceType, budget)) add(video);
  }

  const seedChannelIds = channelSeeds.map(channelIdFromInput).filter(Boolean);
  const seedChannels = await fetchChannels(seedChannelIds, budget);
  for (const channel of seedChannels.values()) {
    if (!channel.uploadsPlaylistId || expandedPlaylistIds.has(channel.uploadsPlaylistId)) continue;
    expandedPlaylistIds.add(channel.uploadsPlaylistId);
    for (const video of await playlistItems(channel.uploadsPlaylistId, `channel:${channel.channelId}`, "channel-uploads", budget)) add(video);
  }

  for (const query of querySeeds) {
    const body = await request("search", { part: "snippet", type: "video", order: "date", maxResults: 50, q: query }, budget);
    for (const [position, item] of (body.items || []).entries()) {
      const videoId = item.id?.videoId;
      if (!videoId) continue;
      add({
        videoId,
        title: item.snippet?.title || "",
        description: item.snippet?.description || "",
        channelId: item.snippet?.channelId || "",
        channelTitle: item.snippet?.channelTitle || "",
        playlistId: "",
        position,
        thumbnails: item.snippet?.thumbnails || {},
        sourceKey: `query:${query}`,
        sourceType: "search",
        sourceMemberships: [],
      });
    }
  }

  const raw = [...candidates.values()];
  for (const candidate of raw) {
    const preferred = candidate.sourceMemberships.find((item) => item.sourceType === "seed-playlist")
      || candidate.sourceMemberships.find((item) => item.sourceType === "channel-uploads");
    if (preferred) {
      candidate.sourcePlaylistId = preferred.playlistId;
      candidate.sourcePlaylistPosition = preferred.position;
      candidate.playlistId = preferred.playlistId;
      candidate.position = preferred.position;
      candidate.sourceType = preferred.sourceType;
    }
  }
  const details = await fetchVideoDetails(raw, budget);
  const channelIds = [...new Set(raw.map((item) => details.get(item.videoId)?.channelId || item.channelId))];
  const channels = await fetchChannels(channelIds, budget);

  const videos = raw.map((item) => {
    const detail = details.get(item.videoId) || {};
    const channelId = detail.channelId || item.channelId;
    return {
      ...item,
      ...detail,
      channelId,
      title: detail.title || item.title,
      channelTitle: detail.channelTitle || item.channelTitle,
      thumbnails: detail.thumbnails && Object.keys(detail.thumbnails).length ? detail.thumbnails : item.thumbnails,
      channel: channels.get(channelId) || null,
    };
  }).sort((a, b) => Date.parse(b.publishedAt || "") - Date.parse(a.publishedAt || ""));
  return { videos, quotaEstimate: budget.used };
}
