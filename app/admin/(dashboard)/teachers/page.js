import AdminEntityManager from "@/components/admin/AdminEntityManager";
import { adminEntity } from "@/lib/admin-data";

export default async function AdminTeachersPage() {
  const teachers = await adminEntity("teachers");
  return <AdminEntityManager entity="teachers" initialItems={teachers} />;
}
