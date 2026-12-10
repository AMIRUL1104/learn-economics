import { adminCounts } from "@/lib/admin-data";

const stats = [
  ["classes", "Total Classes"],
  ["playlists", "Playlists"],
  ["teachers", "Teachers"],
  ["subjects", "Subjects"],
];

export default async function AdminOverviewPage() {
  const counts = await adminCounts();
  return (
    <section>
      <h1 className="mb-1 text-2xl font-bold">Overview</h1>
      <p className="mb-6 text-sm text-muted">A quick summary of your learning library.</p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(([key, label]) => (
          <article key={key} className="rounded-xl border border-border bg-surface p-5">
            <p className="text-sm font-semibold text-muted">{label}</p>
            <p className="mt-2 text-3xl font-bold">{counts[key].toLocaleString()}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
