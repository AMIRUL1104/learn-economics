import AdminPlaylists from "@/components/admin/AdminPlaylists";
import { adminEntity, adminPlaylists } from "@/lib/admin-data";
import { readFilters } from "@/lib/playlist-admin.mjs";

export default async function AdminPlaylistsPage({ searchParams }) {
  const filters = readFilters(searchParams);
  const [playlistPage, teachers, subjects] = await Promise.all([
    adminPlaylists(filters),
    adminEntity("teachers"),
    adminEntity("subjects"),
  ]);
  return (
    <AdminPlaylists
      initialItems={playlistPage.rows}
      initialTotal={playlistPage.total}
      teachers={teachers}
      subjects={subjects}
      initialFilters={filters}
    />
  );
}
