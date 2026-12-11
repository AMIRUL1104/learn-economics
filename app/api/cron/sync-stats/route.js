import { NextResponse } from "next/server";
import { col } from "@/lib/db";
import { withId } from "@/lib/util";
import { refreshClasses, refreshTeacher } from "@/lib/stats";
import { invalidatePublicData } from "@/lib/cache";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const settings = await col("settings");
    const previous = await settings.findOne({ key: "youtubeStatsSync" });
    const interval = 72 * 60 * 60 * 1000;
    if (previous?.completedAt && Date.now() - previous.completedAt < interval) {
      return NextResponse.json({ skipped: true });
    }
    const cls = (await (await col("classes")).find({}).toArray()).map(withId);
    if (cls.length) await refreshClasses(cls);
    let teachers = 0;
    for (const teacher of (await (await col("teachers")).find({}).toArray()).map(withId)) {
      if (teacher.channelUrl && (await refreshTeacher(teacher)) != null) teachers++;
    }
    await settings.updateOne(
      { key: "youtubeStatsSync" },
      { $set: { key: "youtubeStatsSync", completedAt: Date.now() } },
      { upsert: true }
    );
    invalidatePublicData();
    return NextResponse.json({ classes: cls.length, teachers });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
