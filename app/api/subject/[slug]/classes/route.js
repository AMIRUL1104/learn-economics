import { NextResponse } from "next/server";
import { subjectBySlug, subjectClassesPage, subjectPlaylistContext } from "@/lib/data";

export async function GET(req, { params }) {
  const subject = await subjectBySlug(params.slug);
  if (!subject) return NextResponse.json({ error: "Subject not found" }, { status: 404 });

  const search = new URL(req.url).searchParams;
  const requestedView = search.get("view") || "classes";
  const view = ["classes", "notes", "infographics"].includes(requestedView) ? requestedView : null;
  if (!view) return NextResponse.json({ error: "Invalid subject content view" }, { status: 400 });

  const rawSkip = Number(search.get("skip"));
  const skip = Number.isFinite(rawSkip) ? Math.max(0, Math.floor(rawSkip)) : 0;
  const rawLimit = Number(search.get("limit"));
  const limit = Number.isFinite(rawLimit) ? Math.min(50, Math.max(1, Math.floor(rawLimit))) : 24;
  const context = await subjectPlaylistContext(subject);
  const result = await subjectClassesPage({
    subject,
    playlists: context.playlists,
    teachers: context.teachers,
    teacherId: search.get("teacher") || "",
    lang: search.get("lang") || "",
    view,
    skip,
    limit,
  });

  return NextResponse.json(result.items, {
    headers: { "X-Total-Count": String(result.total) },
  });
}
