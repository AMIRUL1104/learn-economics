import { playlistsMeta, subjects } from "@/lib/data";
import { filterByYearSubject } from "@/lib/public-browse.mjs";
import CatalogFilterBar from "@/components/CatalogFilterBar";
import { Empty } from "@/components/Cards";
import PaginatedGrid from "@/components/PaginatedGrid";

export default async function PlaylistsPage({ searchParams }) {
  const text = (key) => (typeof searchParams?.[key] === "string" ? searchParams[key] : "");
  const [{ list }, subs] = await Promise.all([playlistsMeta(), subjects()]);
  const { options, year, subject, playlists } = filterByYearSubject(list, subs, { year: text("year"), subject: text("subject") });
  return (
    <section>
      <h1 className="text-2xl font-bold">Playlists</h1>
      <CatalogFilterBar year={year} subject={subject} subjects={options} />
      {playlists.length
        ? <PaginatedGrid key={`${year}:${subject}`} kind="playlists" items={playlists} />
        : <Empty>No playlists match these filters.</Empty>}
    </section>
  );
}
