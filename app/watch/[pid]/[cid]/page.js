import { notFound } from "next/navigation";
import { getWatch } from "@/lib/data";
import WatchClient from "@/components/WatchClient";
export default async function Watch({ params }) {
  const w = await getWatch(params.pid, params.cid);
  if (!w) notFound();
  const slim = w.classes.map((c) => ({ id: c.id, title: c.title, ytId: c.ytId }));
  return <WatchClient playlist={{ id: w.p.id, title: w.p.title }} classes={slim} cur={w.cur} subject={w.subject} teacher={w.teacher} channel={w.channel} notes={w.notes} />;
}
