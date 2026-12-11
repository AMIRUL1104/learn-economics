import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { col } from "@/lib/db";
import { ytIdFrom } from "@/lib/util";
import { refreshClasses } from "@/lib/stats";
import { invalidatePublicData } from "@/lib/cache";

export async function POST(req) {
  if (!isAdmin()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { playlistId, text } = await req.json();
  if (!playlistId) return NextResponse.json({ error: "Select a playlist" }, { status: 400 });
  const c = await col("classes");
  const last = await c.find({ playlistId }).sort({ order: -1 }).limit(1).toArray();
  let order = last[0]?.order || 0, added = 0; const made = [];
  for (const line of String(text || "").split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 60)) {
    const [link, name] = line.split("|");
    const ytId = ytIdFrom(link);
    if (!ytId || (await c.findOne({ playlistId, ytId }))) continue;
    let title = (name || "").trim();
    if (!title) {
      try { title = (await (await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${ytId}&format=json`)).json()).title; } catch {}
    }
    const ins = await c.insertOne({ title: title || `Class ${order + 1}`, playlistId, ytId, description: "", tags: "", notePdfUrl: "", infographicUrls: [], order: ++order, status: "published", createdAt: new Date() });
    made.push({ id: String(ins.insertedId), ytId }); added++;
  }
  if (made.length && process.env.YOUTUBE_API_KEY) { try { await refreshClasses(made); } catch {} }
  if (added) invalidatePublicData();
  return NextResponse.json({ added });
}
