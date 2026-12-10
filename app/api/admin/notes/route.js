import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { pendingNotesPage } from "@/lib/note-submissions";

export async function GET(request) {
  if (!isAdmin()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const search = new URL(request.url).searchParams;
  const skip = Math.max(0, Number.parseInt(search.get("skip") || "0", 10) || 0);
  const limit = Math.min(50, Math.max(1, Number.parseInt(search.get("limit") || "25", 10) || 25));
  return NextResponse.json(await pendingNotesPage({ skip, limit }));
}
