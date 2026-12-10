import AdminPlaylists from "@/components/admin/AdminPlaylists";
import { adminEntity, adminPlaylists } from "@/lib/admin-data";

export default async function AdminPlaylistsPage({ searchParams }) {
  const search = typeof searchParams?.search === "string" ? searchParams.search : "";
  const [playlistPage, teachers, subjects] = await Promise.all([
    adminPlaylists({ search }),
    adminEntity("teachers"),
    adminEntity("subjects"),
  ]);
  return (
    <AdminPlaylists
      initialItems={playlistPage.rows}
      initialTotal={playlistPage.total}
      teachers={teachers}
      subjects={subjects}
      initialSearch={search}
    />
  );
}
