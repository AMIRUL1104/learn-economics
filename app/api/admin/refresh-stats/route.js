import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { col } from "@/lib/db";
import { withId } from "@/lib/util";
import { refreshClasses, refreshTeacher } from "@/lib/stats";
import { invalidatePublicData } from "@/lib/cache";

export async function POST(req) {
  if (!isAdmin()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const { force = false } = await req.json().catch(() => ({ force: false }));
    const settings = await col("settings");
    const previous = await settings.findOne({ key: "youtubeStatsSync" });
    const interval = 72 * 60 * 60 * 1000;
    if (!force && previous?.completedAt && Date.now() - previous.completedAt < interval) {
      return NextResponse.json({ skipped: true, classes: 0, teachers: 0, nextSyncAt: previous.completedAt + interval });
    }
    const cls = (await (await col("classes")).find({}).toArray()).map(withId);
    if (cls.length) await refreshClasses(cls);
    let t = 0;
    for (const x of (await (await col("teachers")).find({}).toArray()).map(withId)) if (x.channelUrl && (await refreshTeacher(x)) != null) t++;
    await settings.updateOne({ key: "youtubeStatsSync" }, { $set: { key: "youtubeStatsSync", completedAt: Date.now() } }, { upsert: true });
    invalidatePublicData();
    return NextResponse.json({ classes: cls.length, teachers: t, skipped: false });
  } catch (e) { return NextResponse.json({ error: e.message }, { status: 400 }); }
}
