import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { col, oid } from "@/lib/db";
import { appendClasses } from "@/lib/playlist-admin.mjs";
import { invalidatePublicData } from "@/lib/cache";

export async function POST(request) {
  if (!isAdmin()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const { targetId, classIds } = await request.json();
    const result = await appendClasses({ col, oid }, targetId, classIds);
    if (result.moved) invalidatePublicData();
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}
