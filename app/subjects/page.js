import { subjects, playlistsMeta } from "@/lib/data";
import { Empty } from "@/components/Cards";
import PaginatedGrid from "@/components/PaginatedGrid";

export default async function SubjectsPage() {
  const [list, { list: playlists }] = await Promise.all([subjects(), playlistsMeta()]);
  return (
    <section>
      <h1 className="mb-5 text-2xl font-bold">Subjects</h1>
      {list.length
        ? <PaginatedGrid kind="subjects" items={list.map((s) => ({ ...s, playlistCount: playlists.filter((p) => p.subjectId === s.id).length }))} />
        : <Empty>No subjects available yet.</Empty>}
    </section>
  );
}
