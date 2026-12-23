import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { col, oid } from "@/lib/db";
import { commitSplit } from "@/lib/chapter-split.mjs";
import { invalidatePublicData } from "@/lib/cache";

export const maxDuration = 300;

export async function POST(request, { params }) {
  if (!isAdmin()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const result = await commitSplit({ col, oid }, params.id, await request.json());
    invalidatePublicData();
    return NextResponse.json(result);
  } catch (error) {
    invalidatePublicData();
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}
