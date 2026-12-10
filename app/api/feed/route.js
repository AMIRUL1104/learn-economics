import { NextResponse } from "next/server";
import { homepageFeed } from "@/lib/data";

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const offset = Math.max(0, Number(searchParams.get("offset")) || 0);
  const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit")) || 50));
  const academicYear = searchParams.get("year") || "All";
  return NextResponse.json(await homepageFeed({ offset, limit, academicYear }));
}
