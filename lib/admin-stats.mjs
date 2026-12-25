import { YEARS } from "./subject-seed.mjs";
import { attachChannels } from "./channel-ui.mjs";

// Shapes small aggregated rows into chart data. A video counts under its own subject, else its playlist's.
// A video is channel-imported when its playlist (or the split it came from) carries a sourceChannelId.
export function channelStats({ channels, playlists, splits, classGroups }) {
  const byPlaylist = new Map(attachChannels(playlists.map((p) => ({ ...p, id: String(p._id) })), channels, splits.map((s) => ({ id: String(s._id), playlistId: s.playlistId })))
    .filter((p) => p.channel).map((p) => [p.id, p.channel.id]));
  const videos = new Map(channels.map((c) => [c.channelId, 0]));
  for (const { _id, count } of classGroups) {
    const channel = byPlaylist.get(String(_id.playlistId));
    if (channel) videos.set(channel, videos.get(channel) + count);
  }
  const rows = channels.map((c) => ({ id: c.channelId, label: c.title || "Untitled channel", value: videos.get(c.channelId) }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
  return { totalChannels: channels.length, channelVideos: rows.reduce((sum, row) => sum + row.value, 0), videosPerChannel: rows };
}

export function buildStats({ subjects, playlists, classGroups, channels = [], splits = [] }) {
  const names = new Map(subjects.map((s) => [String(s._id), s.name || "Unnamed subject"]));
  const playlistSubject = new Map(playlists.map((p) => [String(p._id), String(p.subjectId || "")]));
  const videos = new Map(), lists = new Map();
  const add = (map, id, n) => map.set(names.has(id) ? id : "", (map.get(names.has(id) ? id : "") || 0) + n);
  for (const id of playlistSubject.values()) add(lists, id, 1);
  for (const { _id, count } of classGroups) add(videos, String(_id.subjectId || playlistSubject.get(String(_id.playlistId)) || ""), count);
  const rows = (map) => [...map].map(([id, value]) => ({ id: id || "none", label: names.get(id) || "No valid subject", value }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
  return {
    ...channelStats({ channels, playlists, splits, classGroups }),
    videosPerSubject: rows(videos),
    playlistsPerSubject: rows(lists),
    years: YEARS.map((year) => ({ id: year, label: year === "All" ? "General" : year, value: subjects.filter((s) => (s.academicYear || "All") === year).length })),
    missingThumbnails: subjects.filter((s) => !String(s.imageUrl || "").trim()).map((s) => ({ id: String(s._id), name: names.get(String(s._id)) })),
  };
}
