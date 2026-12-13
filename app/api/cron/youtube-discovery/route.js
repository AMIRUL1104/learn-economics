import { NextResponse } from "next/server";
import { createDiscoveryRun, executeDiscoveryRun } from "@/lib/discovery";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const run = await createDiscoveryRun("cron");
    if (run.skipped) return NextResponse.json({ skipped: true, reason: run.reason });
    return NextResponse.json({ run: await executeDiscoveryRun(run.id) });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
