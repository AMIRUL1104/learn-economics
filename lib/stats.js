import { col, oid } from "./db";
import { channelSubs, videoStats } from "./youtube";
export async function refreshClasses(docs) {
  const s = await videoStats([...new Set(docs.map((d) => d.ytId))]), c = await col("classes"), now = Date.now();
  await Promise.all(docs.filter((d) => s[d.ytId]).map((d) => c.updateOne({ _id: oid(d.id) }, { $set: { ...s[d.ytId], statsAt: now } })));
  return s;
}
export async function refreshTeacher(t) {
  const n = await channelSubs(t.channelUrl);
  if (n != null) await (await col("teachers")).updateOne({ _id: oid(t.id) }, { $set: { subscribers: n, statsAt: Date.now() } });
  return n;
}
