import { DISCOVERY_ENABLED, DISCOVERY_DISABLED_MESSAGE } from "@/lib/features.mjs";
import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { getDiscoverySettings, saveDiscoverySettings } from "@/lib/discovery";

const unauthorized = () => NextResponse.json({ error: "Unauthorized" }, { status: 401 });

export async function GET() {
  if (!isAdmin()) return unauthorized();
  try {
    return NextResponse.json({
      settings: await getDiscoverySettings(),
      providers: {
        gemini: Boolean(process.env.GEMINI_API_KEY),
        openRouter: Boolean(process.env.OPENROUTER_API_KEY && process.env.OPENROUTER_FREE_MODELS),
      },
    });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PUT(request) {
  if (!isAdmin()) return unauthorized();
  if (!DISCOVERY_ENABLED) return NextResponse.json({ error: DISCOVERY_DISABLED_MESSAGE }, { status: 410 });
  try {
    const settings = await saveDiscoverySettings(await request.json());
    return NextResponse.json({ settings });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}
