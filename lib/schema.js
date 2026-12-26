import { cleanTags, SUBJECT_YEAR_OPTIONS } from "./years.mjs";
import { ytIdFrom } from "./util";
const status = { k: "status", l: "Status", t: "select", opts: ["published", "draft"], optLabels: { published: "Published (visible on site)", draft: "Draft (hidden from site)" } };
const order = { k: "order", l: "Display order (lower numbers first)", t: "num", def: 0 };
export const ENT = {
  teachers: { label: "Teachers", title: "name", fields: [
    { k: "name", l: "Name", req: 1 }, { k: "bio", l: "Bio", t: "area" },
    { k: "channelUrl", l: "YouTube channel URL (use /@handle or /channel/UC… to show subscribers)" }, { k: "photoUrl", l: "Photo", t: "file", accept: "image/png,image/jpeg,image/webp" } ] },
  subjects: { label: "Subjects", title: "name", fields: [
    { k: "name", l: "Name", req: 1 }, { k: "nameBn", l: "Bangla Name" }, { k: "code", l: "Course code (optional)" },
    { k: "slug", l: "Slug (lowercase English, e.g. micro)", req: 1 },
    { k: "academicYear", l: "Academic year", t: "select", opts: SUBJECT_YEAR_OPTIONS, optLabels: { "Honours 4th Year": "Honours 4th Year (Final Year)", Masters: "Masters (old: shows in both)" }, def: "All" },
    { k: "icon", l: "Icon (emoji; use a distinct icon for each subject)", def: "🧮" },
    { k: "color", l: "Accent color", t: "color", def: "#4c5bff" },
    { k: "imageUrl", l: "Subject card image (single 16:9 PNG, JPG, or WebP; e.g. 1280×720 or 800×450)", t: "file", accept: "image/png,image/jpeg,image/webp" },
    { k: "description", l: "Description", t: "area" },
    { k: "syllabusNotes", l: "Syllabus Notes", t: "area" }, order ] },
  playlists: { label: "Playlists", title: "title", fields: [
    { k: "title", l: "Title (chapter or series)", req: 1 }, { k: "subjectId", l: "Subject", ref: "subjects", req: 1 },
    { k: "teacherId", l: "Teacher", ref: "teachers" },     { k: "lang", l: "Language", t: "select", opts: ["বাংলা", "English"], optLabels: { "বাংলা": "Bengali", English: "English" } },
    { k: "ytPlaylistUrl", l: "YouTube playlist URL (optional; imports videos as classes)" },
    { k: "description", l: "Description", t: "area" }, order, status ] },
  classes: { label: "Classes", title: "title", fields: [
    { k: "title", l: "Title", req: 1 }, { k: "playlistId", l: "Playlist", ref: "playlists", req: 1 },
    { k: "subjectId", l: "Subject (optional)", ref: "subjects" },
    { k: "yt", l: "YouTube URL", req: 1 }, { k: "description", l: "Description (optional)", t: "area" },
    { k: "notePdfUrl", l: "Notes PDF (optional)", t: "file", accept: "application/pdf" }, status ] },
};
export const has = (e) => Object.prototype.hasOwnProperty.call(ENT, e);
export function prepare(ent, b) {
  const out = {};
  for (const f of ENT[ent].fields) {
    let v = b[f.k];
    if (f.t === "num") v = Number(v) || 0;
    else if (f.t === "files") v = Array.isArray(v) ? v : [];
    else v = typeof v === "string" ? v.trim() : v ?? "";
    if (f.t === "select" && !f.opts.includes(v)) v = f.opts[0];
    if (f.req && !v) throw new Error(`${f.l} is required`);
    out[f.k] = v;
  }
  if (ent === "subjects") {
    const source = String(out.name || "").trim();
    if (!out.slug) out.slug = source.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }
  if (ent === "subjects" && !/^[a-z0-9-]+$/.test(out.slug)) throw new Error("Slug may contain lowercase English letters, numbers, and hyphens only");
  if (ent === "classes") { out.ytId = ytIdFrom(out.yt); if (!out.ytId) throw new Error("Enter a valid YouTube URL"); delete out.yt; }
  // Tags are written only when the form sent them, so other callers never wipe them.
  if (ent === "playlists" && (b.relatedSubjectIds || b.years)) Object.assign(out, cleanTags({ ...b, subjectId: out.subjectId }));
  return out;
}
