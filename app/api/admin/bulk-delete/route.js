import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { col, oid } from "@/lib/db";
import { invalidatePublicData } from "@/lib/cache";

export async function POST(req) {
  if (!isAdmin()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const { ids = [] } = await req.json();
    if (!Array.isArray(ids) || !ids.length) throw new Error("Select at least one video");
    const safeIds = ids.map(oid).filter(Boolean);
    if (!safeIds.length) throw new Error("No valid videos selected");
    const result = await (await col("classes")).deleteMany({ _id: { $in: safeIds } });
    if (result.deletedCount) invalidatePublicData();
    return NextResponse.json({ deleted: result.deletedCount });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}
