import { NextResponse } from "next/server";
import { publicChannelsPage } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  return NextResponse.json(await publicChannelsPage(searchParams.get("page"), searchParams.get("limit")));
}
