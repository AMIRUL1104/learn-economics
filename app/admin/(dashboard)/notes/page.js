import AdminNotes from "@/components/admin/AdminNotes";
import { pendingNotesPage } from "@/lib/note-submissions";

export default async function AdminNotesPage() {
  const initialPage = await pendingNotesPage();
  return <AdminNotes initialPage={initialPage} />;
}
