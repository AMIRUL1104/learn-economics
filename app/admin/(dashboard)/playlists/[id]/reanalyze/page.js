import { notFound } from "next/navigation";
import { col, oid } from "@/lib/db";
import ReanalyzePanel from "@/components/admin/ReanalyzePanel";

export const dynamic = "force-dynamic";

export default async function ReanalyzePage({ params }) {
  const _id = oid(params.id);
  const playlist = _id && await (await col("playlists")).findOne({ _id });
  if (!playlist) notFound();
  const subjects = (await (await col("subjects")).find({}).toArray()).map((s) => ({ id: String(s._id), name: s.name, academicYear: s.academicYear || "All" }));
  const classes = await (await col("classes")).find({ playlistId: params.id }).toArray();
  return <ReanalyzePanel playlist={{ id: params.id, title: playlist.title, subjectId: playlist.subjectId || "" }} subjects={subjects} videoCount={classes.length} />;
}
