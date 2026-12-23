import AdminClasses from "@/components/admin/AdminClasses";
import { adminClasses, adminClassLookups } from "@/lib/admin-data";

export default async function AdminClassesPage({ searchParams }) {
  const playlistId = typeof searchParams?.playlistId === "string" ? searchParams.playlistId : "";
  const classPage = await adminClasses({ playlistId });
  const lookups = await adminClassLookups();
  return (
    <AdminClasses
      initialItems={classPage.rows}
      initialTotal={classPage.total}
      initialPlaylistId={playlistId}
      initialOptions={lookups.playlistOptions}
      teachers={lookups.teachers}
      subjects={lookups.subjects}
    />
  );
}
