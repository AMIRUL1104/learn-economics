import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { createDiscoveryRun, executeDiscoveryRun, getDiscoveryRun, listDiscoveryRuns } from "@/lib/discovery";

const unauthorized = () => NextResponse.json({ error: "Unauthorized" }, { status: 401 });
export const maxDuration = 300;

export async function GET() {
  if (!isAdmin()) return unauthorized();
  try {
    return NextResponse.json({ runs: await listDiscoveryRuns() });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST() {
  if (!isAdmin()) return unauthorized();
  let run;
  try {
    run = await createDiscoveryRun("manual");
    const completed = await executeDiscoveryRun(run.id);
    return NextResponse.json({ run: completed });
  } catch (error) {
    return NextResponse.json({ error: error.message, run: run ? await getDiscoveryRun(run.id) : null }, { status: 500 });
  }
}
