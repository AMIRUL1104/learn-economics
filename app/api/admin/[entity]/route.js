import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { col } from "@/lib/db";
import { has, prepare } from "@/lib/schema";
import { esc, withId } from "@/lib/util";
import { refreshClasses } from "@/lib/stats";
import { invalidatePublicData } from "@/lib/cache";
const deny = () => NextResponse.json({ error: "Unauthorized" }, { status: 401 });

export async function GET(req, { params }) {
  if (!isAdmin()) return deny();
  if (!has(params.entity)) return NextResponse.json({ error: "?" }, { status: 404 });
  const search = new URL(req.url).searchParams;
  const collection = await col(params.entity);
  if (params.entity === "playlists" && search.get("options") === "1") {
    const skip = Math.max(0, Number(search.get("skip")) || 0);
    const limit = Math.min(100, Math.max(1, Number(search.get("limit")) || 30));
    const [rows, total] = await Promise.all([
      collection.find({}, { projection: { title: 1, subjectId: 1, teacherId: 1, ytPlaylistUrl: 1, status: 1, order: 1, createdAt: 1 } }).sort({ order: 1, createdAt: 1 }).skip(skip).limit(limit).toArray(),
      collection.countDocuments({}),
    ]);
    return NextResponse.json(rows.map(withId), { headers: { "X-Total-Count": String(total) } });
  }
  const paged = params.entity === "classes" || params.entity === "playlists";
  const skip = paged ? Math.max(0, Number(search.get("skip")) || 0) : 0;
  const requestedLimit = Number(search.get("limit"));
  const limit = params.entity === "classes" ? 50 : params.entity === "playlists" ? Math.min(100, Math.max(1, requestedLimit || 30)) : 0;
  const query = params.entity === "classes" && search.get("playlistId")
    ? { playlistId: search.get("playlistId") }
    : params.entity === "playlists" && search.get("search")
      ? { $or: [{ title: { $regex: esc(search.get("search")), $options: "i" } }, { description: { $regex: esc(search.get("search")), $options: "i" } }] }
      : {};
  const rows = await collection.find(query).sort({ order: 1, createdAt: 1 }).skip(skip).limit(limit).toArray();
  if (params.entity === "classes") {
    const total = await collection.countDocuments(query);
    return NextResponse.json(rows.map(withId), { headers: { "X-Total-Count": String(total) } });
  }
  if (params.entity !== "playlists") return NextResponse.json(rows.map(withId));
  const total = await collection.countDocuments(query);
  const playlistIds = rows.map((row) => String(row._id));
  const classes = playlistIds.length
    ? await (await col("classes")).aggregate([
      { $match: { playlistId: { $in: playlistIds } } },
      { $sort: { playlistId: 1, order: 1, createdAt: 1 } },
      { $group: { _id: "$playlistId", item: { $first: "$$ROOT" } } },
    ]).toArray()
    : [];
  const firstClass = new Map(classes.map(({ _id, item }) => [_id, withId(item)]));
  return NextResponse.json(rows.map((row) => ({ ...withId(row), firstClass: firstClass.get(String(row._id)) || null })), { headers: { "X-Total-Count": String(total) } });
}
export async function POST(req, { params }) {
  if (!isAdmin()) return deny();
  if (!has(params.entity)) return NextResponse.json({ error: "?" }, { status: 404 });
  try {
    const doc = prepare(params.entity, await req.json());
    const c = await col(params.entity);
    if (params.entity === "subjects" && (await c.findOne({ slug: doc.slug }))) throw new Error("This slug already exists");
    doc.createdAt = new Date();
    const r = await c.insertOne(doc);
    if (params.entity === "classes" && process.env.YOUTUBE_API_KEY) { try { await refreshClasses([{ id: String(r.insertedId), ytId: doc.ytId }]); } catch {} }
    invalidatePublicData();
    return NextResponse.json({ id: String(r.insertedId) });
  } catch (e) { return NextResponse.json({ error: e.message }, { status: 400 }); }
}
