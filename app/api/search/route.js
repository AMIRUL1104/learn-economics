import { NextResponse } from "next/server";
import { search } from "@/lib/data";
export async function GET(req) {
  const q = (new URL(req.url).searchParams.get("q") || "").trim();
  if (!q) return NextResponse.json({ subjects: [], playlists: [], classes: [] });
  const r = await search(q, {}, 6);
  return NextResponse.json({
    subjects: r.subjects.slice(0, 3).map((s) => ({ id: s.id, name: s.name, slug: s.slug, icon: s.icon })),
    playlists: r.playlists.slice(0, 4).map((p) => ({ id: p.id, title: p.title })),
    classes: r.classes.slice(0, 6).map((c) => ({ id: c.id, title: c.title, playlistId: c.playlistId })),
  });
}
