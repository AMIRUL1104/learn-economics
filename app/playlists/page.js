import { playlistsMeta } from "@/lib/data";
import { Empty } from "@/components/Cards";
import PaginatedGrid from "@/components/PaginatedGrid";

export default async function PlaylistsPage() {
  const { list } = await playlistsMeta();
  return (
    <section>
      <h1 className="mb-5 text-2xl font-bold">Playlists</h1>
      {list.length
        ? <PaginatedGrid kind="playlists" items={list} />
        : <Empty>No playlists available yet.</Empty>}
    </section>
  );
}
