import { NextResponse } from "next/server";
import { classesByIds } from "@/lib/data";
export async function GET(req) {
  const ids = (new URL(req.url).searchParams.get("ids") || "").split(",").filter(Boolean).slice(0, 100);
  return NextResponse.json(await classesByIds(ids));
}
