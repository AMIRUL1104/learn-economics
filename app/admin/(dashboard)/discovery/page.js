import AdminDiscovery from "@/components/admin/AdminDiscovery";
import { adminEntity } from "@/lib/admin-data";
import { getDiscoverySettings, listDiscoveryRuns, listStaging } from "@/lib/discovery";

export default async function AdminDiscoveryPage() {
  const [settings, initialQueue, runs, subjects, teachers] = await Promise.all([
    getDiscoverySettings(),
    listStaging({ status: "pending" }),
    listDiscoveryRuns(5),
    adminEntity("subjects"),
    adminEntity("teachers"),
  ]);
  return (
    <AdminDiscovery
      initialSettings={settings}
      initialQueue={initialQueue}
      initialRuns={runs}
      subjects={subjects}
      teachers={teachers}
      providers={{
        gemini: Boolean(process.env.GEMINI_API_KEY),
        openRouter: Boolean(process.env.OPENROUTER_API_KEY && process.env.OPENROUTER_FREE_MODELS),
      }}
    />
  );
}
