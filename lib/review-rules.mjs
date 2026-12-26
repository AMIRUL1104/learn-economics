// Pure review rules shared by the server and the admin UI (no Node imports).
const PROVISIONAL = /^(?:(?:new\s+)?(?:chapter|group|part|untitled|অধ্যায়)\s*[-.:#]?\s*[0-9০-৯]*)$/u;

export function isProvisionalTitle(title) {
  const value = String(title || "").normalize("NFC").trim().toLowerCase();
  return !value || PROVISIONAL.test(value);
}

// A title equal to the YouTube playlist title is real, whatever it looks like.
export const needsTitle = (chapter, playlistTitle = "") =>
  isProvisionalTitle(chapter.title) && !(chapter.title?.trim() && chapter.title.trim() === String(playlistTitle).slice(0, 180).trim());

export const uniqueFlags = (flags = []) => [...new Map(flags.map((flag) => [flag.type, flag])).values()];

export const liveDuplicates = (videos = []) => videos.filter((v) => v.action === "include" && v.flags?.some((f) => f.type === "live"));

// `blocking` entries stop publishing; the rest are warnings. `fix` names the button to show.
export function publishBlockers(item) {
  const name = `"${item.title}"`;
  const out = [];
  const add = (code, fix, message, blocking = true) => out.push({ code, fix, message, blocking });
  if (!item.chapters?.length) add("analyze", "analyze", `${name}: not analyzed yet.`);
  const videos = (item.videos || []).filter((v) => v.action !== "skip");
  if (item.videos?.length && !videos.length) add("empty", "open", `${name}: every video is skipped. Include one or dismiss the playlist.`);
  if (item.chapters?.length && videos.length) {
    const used = item.chapters.map((c, i) => ({ ...c, number: i + 1, count: videos.filter((v) => v.chapter === c.key).length })).filter((c) => c.count);
    if (!used.length) add("unassigned", "open", `${name}: no video is assigned to a chapter.`);
    const noSubject = used.filter((c) => !(c.subjectId || item.subjectId));
    if (noSubject.length) add("subject", "open", `${name}: subject is not set for ${noSubject.map((c) => `Chapter ${c.number}`).join(", ")}.`);
    const untitled = used.filter((c) => needsTitle(c, item.title));
    if (untitled.length) add("titles", "titles", `${name}: missing chapter title for ${untitled.map((c) => `Chapter ${c.number} (${c.count} videos)`).join(", ")}.`);
  }
  const duplicates = liveDuplicates(item.videos).length;
  if (duplicates) add("duplicates", "skip", `${name}: ${duplicates} video(s) already in DB are set to Include and would be added again.`, false);
  return out;
}
