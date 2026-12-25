import { DISCOVERY_ENABLED, DISCOVERY_DISABLED_MESSAGE } from "@/lib/features.mjs";
import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { approveStaging, rejectStaging, updateStagingDocument } from "@/lib/discovery";

export async function PUT(request, { params }) {
  if (!isAdmin()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!DISCOVERY_ENABLED) return NextResponse.json({ error: DISCOVERY_DISABLED_MESSAGE }, { status: 410 });
  try {
    return NextResponse.json({ item: await updateStagingDocument(params.id, await request.json()) });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}

export async function POST(request, { params }) {
  if (!isAdmin()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!DISCOVERY_ENABLED) return NextResponse.json({ error: DISCOVERY_DISABLED_MESSAGE }, { status: 410 });
  try {
    const body = await request.json();
    if (body.action === "approve") return NextResponse.json(await approveStaging(params.id));
    if (body.action === "reject") return NextResponse.json(await rejectStaging(params.id));
    if (body.action === "reject-videos") return NextResponse.json(await rejectStaging(params.id, body.videoIds));
    return NextResponse.json({ error: "Unknown review action." }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}
