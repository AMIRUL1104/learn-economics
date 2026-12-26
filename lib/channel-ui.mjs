import { parseChannelRef } from "./channels.mjs";

export function formatDate(value) {
  const date = new Date(value || "");
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dhaka" }).format(date);
}

export function formatDateTime(value) {
  const date = new Date(value || "");
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Dhaka" })
    .format(date).replace(/\b(am|pm)\b/, (m) => m.toUpperCase()).replace(" at ", ", ");
}

export const CHANNEL_SORTS = [["az", "Name A–Z"], ["za", "Name Z–A"], ["scanned", "Last scanned"], ["playlists", "Public playlists"], ["imported", "Imported"]];
export function filterChannels(cards, search = "", sort = "az") {
  const term = search.trim().toLowerCase();
  const byName = (a, b) => a.title.localeCompare(b.title, ["en", "bn"]);
  const compare = {
    az: byName,
    za: (a, b) => byName(b, a),
    scanned: (a, b) => String(b.lastScanned).localeCompare(String(a.lastScanned)) || byName(a, b),
    playlists: (a, b) => (b.playlistCount || 0) - (a.playlistCount || 0) || byName(a, b),
    imported: (a, b) => b.imported - a.imported || byName(a, b),
  }[sort] || byName;
  return cards.filter((c) => !term || [c.title, c.handle, ...c.tags].some((v) => String(v).toLowerCase().includes(term))).sort(compare);
}

const handleKey = (value) => String(value || "").trim().replace(/^@/, "").toLowerCase();

// Accepts one object or an array, like a MongoDB Atlas insert.
export function validateChannelJson(text, existing = []) {
  if (!String(text).trim()) return { rows: [], errors: [] };
  let data;
  try { data = JSON.parse(text); } catch (error) { return { rows: [], errors: [`Invalid JSON: ${error.message}`] }; }
  const rows = Array.isArray(data) ? data : [data];
  const errors = [];
  if (!rows.length) errors.push("The array is empty.");
  if (rows.length > 25) errors.push("Add at most 25 channels at a time.");
  const known = new Set(existing.flatMap((c) => [c.channelId, handleKey(c.handle)]).filter(Boolean));
  const seen = new Set();
  rows.forEach((row, index) => {
    const at = `Channel ${index + 1}`;
    if (!row || typeof row !== "object" || Array.isArray(row)) return errors.push(`${at}: must be an object.`);
    for (const key of ["channelId", "handle", "url", "title", "teacherId", "notes"]) {
      if (row[key] !== undefined && typeof row[key] !== "string") errors.push(`${at}: "${key}" must be text.`);
    }
    if (row.tags !== undefined && !(Array.isArray(row.tags) && row.tags.every((t) => typeof t === "string"))) errors.push(`${at}: "tags" must be a list of text.`);
    if (!String(row.title || "").trim()) errors.push(`${at}: "title" is required.`);
    const ref = parseChannelRef(row.channelId) || parseChannelRef(row.handle) || parseChannelRef(row.url);
    if (!ref) return errors.push(`${at}: needs a valid "channelId", "@handle" or channel "url".`);
    const key = ref.id || handleKey(ref.forHandle || ref.forUsername);
    if (known.has(key)) errors.push(`${at}: already added.`);
    if (seen.has(key)) errors.push(`${at}: listed twice.`);
    seen.add(key);
  });
  return { rows: errors.length ? [] : rows, errors };
}

// Mirrors the order the step endpoint works in, so the panel can name what is running.
export function nextWork(items) {
  const count = (status) => items.filter((i) => i.status === status).length;
  const counts = { fetch: count("pending_fetch"), queued: count("queued") + count("grouping"), review: count("review"), waiting: count("waiting"), failed: count("failed") };
  const fetching = items.find((i) => ["pending_fetch", "fetching"].includes(i.status));
  if (fetching) return { stage: "fetch", title: fetching.title, counts };
  const grouping = items.find((i) => i.status === "grouping") || items.find((i) => i.status === "queued" && i.subjectId);
  if (grouping) return { stage: "group", title: grouping.title, counts };
  const unmatched = items.filter((i) => i.status === "queued");
  return { stage: unmatched.length ? "subject" : "done", title: unmatched.length ? `${unmatched.length} playlist(s)` : "", counts };
}

export function summarizeItems(items, scan = {}) {
  const sum = (key) => items.reduce((n, item) => n + (item.stats?.[key] || 0), 0);
  return {
    rows: [
      ["Playlists found", scan.found || 0], ["Newly added", scan.added || 0], ["Already live", scan.alreadyLive || 0], ["Already staged", scan.alreadyStaged || 0],
      ["Videos staged", sum("total")], ["Overlaps", sum("overlaps")], ["Skipped: by you", sum("skipped")], ["Skipped: rejected", sum("rejected")], ["Skipped: private/deleted", sum("unavailable")],
      ["In review", items.filter((i) => i.status === "review").length], ["Published", items.filter((i) => i.status === "published").length],
    ],
    errors: items.filter((i) => ["failed", "waiting"].includes(i.status)).map((i) => `${i.title}: ${i.error}`),
  };
}

// Adds `channel` to playlists. Extra chapter playlists inherit it from the playlist they were split from.
export function attachChannels(playlists, channels, splits = []) {
  const byChannel = new Map(channels.map((c) => [c.channelId, { id: c.channelId, name: c.title, thumbnail: c.thumbnail || "", handle: c.handle || "" }]));
  const byId = new Map(playlists.map((p) => [p.id, p]));
  const sources = new Map(splits.map((s) => [String(s.id), s.playlistId]));
  return playlists.map((p) => {
    const parent = byId.get(sources.get(String(p.chapterSplitKey || "").split(":")[0]));
    return { ...p, channel: byChannel.get(p.sourceChannelId || parent?.sourceChannelId) || null };
  });
}

// The same change a PATCH makes, applied locally so the next edit builds on it.
export function applyPatch(item, body) {
  if (!item) return item;
  return {
    ...item,
    ...(body.chapters ? { chapters: body.chapters.map((c) => ({ ...item.chapters.find((old) => old.key === c.key), ...c })) } : {}),
    ...(body.videos ? { videos: item.videos.map((v) => ({ ...v, ...body.videos[v.ytId] })) } : {}),
  };
}
