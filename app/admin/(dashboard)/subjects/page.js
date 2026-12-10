import AdminEntityManager from "@/components/admin/AdminEntityManager";
import { adminEntity } from "@/lib/admin-data";

export default async function AdminSubjectsPage() {
  const subjects = await adminEntity("subjects");
  return <AdminEntityManager entity="subjects" initialItems={subjects} />;
}
