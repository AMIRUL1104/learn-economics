// `channels` collection: channelId (unique), handle, title, teacherId?, tags[], notes, thumbnail,
// playlistCount, videoCount, verifiedAt, lastScannedAt, createdAt.

const text = (value) => String(value ?? "").trim();

// Returns how to look a channel up, or null. Plain names are never searched.
export function parseChannelRef(value) {
  let input = text(value);
  if (/^(https?:\/\/)?(www\.|m\.)?youtube\.com\//i.test(input)) {
    const path = input.replace(/^(https?:\/\/)?[^/]+\//i, "").split(/[?#]/)[0];
    const [first, second] = path.split("/");
    if (first === "channel") input = second || "";
    else if (first === "user" && second) return { forUsername: second };
    else if (first?.startsWith("@")) input = first;
    else return null;
  }
  try { input = decodeURIComponent(input); } catch { return null; }
  if (/^UC[\w-]{22}$/.test(input)) return { id: input };
  if (/^@[^\s/?#]{3,}$/.test(input)) return { forHandle: input };
  return null;
}

const words = (value) => text(value).normalize("NFC").toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
export function titlesMatch(expected, actual) {
  const a = words(expected), b = words(actual);
  if (!a.length || !b.length) return false;
  if (a.join("") === b.join("")) return true;
  const shared = new Set(a.filter((word) => b.includes(word))).size;
  return shared / new Set([...a, ...b]).size >= 0.6;
}

const handleKey = (value) => text(value).replace(/^@/, "").toLowerCase();

export function youtubeLookup(apiKey, fetchImpl = fetch) {
  async function call(path, params) {
    const url = new URL(`https://www.googleapis.com/youtube/v3/${path}`);
    for (const [name, value] of Object.entries({ ...params, key: apiKey })) url.searchParams.set(name, value);
    const response = await fetchImpl(url);
    const body = await response.json();
    // An API failure must never be reported as "not found".
    if (!response.ok) throw new Error(`YouTube API: ${body.error?.message || response.status}`);
    return body;
  }
  return {
    async channel(ref) {
      const item = (await call("channels", { part: "snippet,statistics", ...ref })).items?.[0];
      return item ? {
        channelId: item.id,
        title: item.snippet.title,
        handle: item.snippet.customUrl || "",
        thumbnail: item.snippet.thumbnails?.default?.url || "",
        videoCount: Number(item.statistics?.videoCount) || 0,
      } : null;
    },
    async playlistCount(channelId) {
      return (await call("playlists", { part: "id", channelId, maxResults: "1" })).pageInfo?.totalResults || 0;
    },
  };
}

export async function checkChannelRows(rows, { lookup, existingIds = [], teacherIds = [] }) {
  if (!Array.isArray(rows)) throw new Error("The seed file must contain a JSON array of channels.");
  const known = new Set(existingIds), seen = new Set();
  const results = [];
  for (const [index, row] of rows.entries()) {
    const result = (status, reason, channel) => results.push({
      row: index + 1, input: text(row?.channelId || row?.handle || row?.url || row?.title), status, reason, ...(channel ? { found: channel } : {}), source: row,
    });
    const ref = parseChannelRef(row?.channelId) || parseChannelRef(row?.handle) || parseChannelRef(row?.url);
    if (!ref) { result("not found", "No valid channelId, @handle or channel URL. Names are not searched."); continue; }
    const channel = await lookup.channel(ref);
    if (!channel) { result("not found", "YouTube has no channel for this reference."); continue; }
    const teacherId = text(row.teacherId);
    if (known.has(channel.channelId)) result("duplicate", "Already in the channels collection.", channel);
    else if (seen.has(channel.channelId)) result("duplicate", "Listed more than once in this file.", channel);
    else if (!titlesMatch(row.title, channel.title)) result("mismatch", row.title ? `Expected "${text(row.title)}", YouTube says "${channel.title}".` : "Add the expected title so it can be compared.", channel);
    else if (text(row.handle) && handleKey(row.handle) !== handleKey(channel.handle)) result("mismatch", `Expected handle ${text(row.handle)}, YouTube says ${channel.handle || "none"}.`, channel);
    else if (teacherId && !teacherIds.includes(teacherId)) result("mismatch", `No teacher with id ${teacherId}.`, channel);
    else { seen.add(channel.channelId); result("ok", "Verified.", channel); }
  }
  return results;
}

// `repo` and `lookup` are injected. Only `ok` rows are written, and only when `apply` is true.
export async function runChannelSeed(repo, lookup, rows, { apply = false, now = new Date() } = {}) {
  const results = await checkChannelRows(rows, { lookup, existingIds: await repo.channelIds(), teacherIds: await repo.teacherIds() });
  let inserted = 0;
  if (apply) {
    await repo.ensureIndex();
    for (const { status, found, source } of results) {
      if (status !== "ok") continue;
      const tags = [...new Set((Array.isArray(source.tags) ? source.tags : []).map(text).filter(Boolean))];
      inserted += await repo.insertIfMissing({
        ...found, playlistCount: await lookup.playlistCount(found.channelId),
        teacherId: text(source.teacherId), tags, notes: text(source.notes),
        verifiedAt: now, lastScannedAt: null, createdAt: now,
      });
    }
  }
  const counts = { ok: 0, mismatch: 0, "not found": 0, duplicate: 0 };
  for (const { status } of results) counts[status]++;
  return { applied: apply, inserted, counts, results: results.map(({ source, ...rest }) => rest) };
}

export function channelCards(channels, teachers, importedCounts) {
  const names = new Map(teachers.map((teacher) => [String(teacher.id ?? teacher._id), teacher.name]));
  const date = (value) => value ? new Date(value).toISOString().slice(0, 10) : "";
  return channels.map((channel) => ({
    channelId: channel.channelId,
    title: channel.title || "Untitled channel",
    handle: channel.handle || "",
    thumbnail: channel.thumbnail || "",
    teacher: names.get(channel.teacherId) || "",
    tags: channel.tags || [],
    notes: channel.notes || "",
    playlistCount: channel.playlistCount ?? null,
    imported: importedCounts.get(channel.channelId) || 0,
    lastScanned: date(channel.lastScannedAt),
    verified: date(channel.verifiedAt),
  })).sort((a, b) => a.title.localeCompare(b.title, ["en", "bn"]));
}
