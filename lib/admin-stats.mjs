import { YEARS } from "./subject-seed.mjs";

// Shapes small aggregated rows into chart data. A video counts under its own subject, else its playlist's.
export function buildStats({ subjects, playlists, classGroups, staging, chapterReviews = 0 }) {
  const names = new Map(subjects.map((s) => [String(s._id), s.name || "Unnamed subject"]));
  const playlistSubject = new Map(playlists.map((p) => [String(p._id), String(p.subjectId || "")]));
  const videos = new Map(), lists = new Map();
  const add = (map, id, n) => map.set(names.has(id) ? id : "", (map.get(names.has(id) ? id : "") || 0) + n);
  for (const id of playlistSubject.values()) add(lists, id, 1);
  for (const { _id, count } of classGroups) add(videos, String(_id.subjectId || playlistSubject.get(String(_id.playlistId)) || ""), count);
  const rows = (map) => [...map].map(([id, value]) => ({ id: id || "none", label: names.get(id) || "No valid subject", value }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
  const status = (name) => staging.find((item) => item._id === name)?.count || 0;
  return {
    videosPerSubject: rows(videos),
    playlistsPerSubject: rows(lists),
    years: YEARS.map((year) => ({ id: year, label: year === "All" ? "General" : year, value: subjects.filter((s) => (s.academicYear || "All") === year).length })),
    discovery: { pending: status("pending"), approved: status("approved") },
    chapterReviews,
    missingThumbnails: subjects.filter((s) => !String(s.imageUrl || "").trim()).map((s) => ({ id: String(s._id), name: names.get(String(s._id)) })),
  };
}
