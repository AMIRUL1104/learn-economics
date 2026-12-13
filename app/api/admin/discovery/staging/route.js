import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { listStaging } from "@/lib/discovery";

export async function GET(request) {
  if (!isAdmin()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const search = new URL(request.url).searchParams;
    const skip = Math.max(0, Number(search.get("skip")) || 0);
    const limit = Math.min(50, Math.max(1, Number(search.get("limit")) || 20));
    const status = ["pending", "approved", "rejected", "publishing", "all"].includes(search.get("status"))
      ? search.get("status")
      : "pending";
    return NextResponse.json(await listStaging({ skip, limit, status }));
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
