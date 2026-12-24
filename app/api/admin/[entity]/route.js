import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { col } from "@/lib/db";
import { has, prepare } from "@/lib/schema";
import { withId } from "@/lib/util";
import { adminPlaylists, adminPlaylistOptions } from "@/lib/admin-data";
import { readFilters } from "@/lib/playlist-admin.mjs";
import { refreshClasses } from "@/lib/stats";
import { invalidatePublicData } from "@/lib/cache";
import { createPlaylist } from "@/lib/playlist-dedup.mjs";
const deny = () => NextResponse.json({ error: "Unauthorized" }, { status: 401 });

export async function GET(req, { params }) {
  if (!isAdmin()) return deny();
  if (!has(params.entity)) return NextResponse.json({ error: "?" }, { status: 404 });
  const search = new URL(req.url).searchParams;
  const collection = await col(params.entity);
  if (params.entity === "playlists") {
    if (search.get("options") === "1") return NextResponse.json(await adminPlaylistOptions());
    const skip = Math.max(0, Number(search.get("skip")) || 0);
    const limit = Math.min(100, Math.max(1, Number(search.get("limit")) || 30));
    const { rows, total } = await adminPlaylists({ ...readFilters(search), skip, limit });
    return NextResponse.json(rows, { headers: { "X-Total-Count": String(total) } });
  }
  const isClasses = params.entity === "classes";
  const skip = isClasses ? Math.max(0, Number(search.get("skip")) || 0) : 0;
  const query = isClasses && search.get("playlistId") ? { playlistId: search.get("playlistId") } : {};
  const rows = await collection.find(query).sort({ order: 1, createdAt: 1 }).skip(skip).limit(isClasses ? 50 : 0).toArray();
  if (!isClasses) return NextResponse.json(rows.map(withId));
  const total = await collection.countDocuments(query);
  return NextResponse.json(rows.map(withId), { headers: { "X-Total-Count": String(total) } });
}
export async function POST(req, { params }) {
  if (!isAdmin()) return deny();
  if (!has(params.entity)) return NextResponse.json({ error: "?" }, { status: 404 });
  try {
    const doc = prepare(params.entity, await req.json());
    const c = await col(params.entity);
    if (params.entity === "subjects" && (await c.findOne({ slug: doc.slug }))) throw new Error("This slug already exists");
    doc.createdAt = new Date();
    const r = params.entity === "playlists" ? await createPlaylist(c, doc) : await c.insertOne(doc);
    if (params.entity === "classes" && process.env.YOUTUBE_API_KEY) { try { await refreshClasses([{ id: String(r.insertedId), ytId: doc.ytId }]); } catch {} }
    invalidatePublicData();
    return NextResponse.json({ id: String(r.insertedId) });
  } catch (e) { return NextResponse.json({ error: e.message, duplicate: e.duplicate }, { status: e.duplicate ? 409 : 400 }); }
}
