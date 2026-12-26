import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { adminCounts } from "@/lib/admin-data";
import AdminNav from "@/components/admin/AdminNav";
import AdminSyncButton from "@/components/admin/AdminSyncButton";

export default async function AdminLayout({ children }) {
  if (!isAdmin()) redirect("/admin/login");
  const counts = await adminCounts();

  return (
    <div className="min-h-screen bg-bg text-fg">
      <AdminNav counts={counts} />
      <main className="min-h-screen md:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 glass-panel border-b px-4 pl-16 md:pl-6">
          <div className="ml-auto"><AdminSyncButton /></div>
        </header>
        <div className="mx-auto max-w-6xl p-4 md:p-6">{children}</div>
      </main>
    </div>
  );
}
