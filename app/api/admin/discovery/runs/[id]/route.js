import { DISCOVERY_ENABLED, DISCOVERY_DISABLED_MESSAGE } from "@/lib/features.mjs";
import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { executeDiscoveryRun, getDiscoveryRun } from "@/lib/discovery";

const unauthorized = () => NextResponse.json({ error: "Unauthorized" }, { status: 401 });
export const maxDuration = 300;

export async function GET(_, { params }) {
  if (!isAdmin()) return unauthorized();
  try {
    const run = await getDiscoveryRun(params.id);
    return run ? NextResponse.json({ run }) : NextResponse.json({ error: "Run not found." }, { status: 404 });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(_, { params }) {
  if (!isAdmin()) return unauthorized();
  if (!DISCOVERY_ENABLED) return NextResponse.json({ error: DISCOVERY_DISABLED_MESSAGE }, { status: 410 });
  try {
    return NextResponse.json({ run: await executeDiscoveryRun(params.id) });
  } catch (error) {
    return NextResponse.json({ error: error.message, run: await getDiscoveryRun(params.id) }, { status: 500 });
  }
}
