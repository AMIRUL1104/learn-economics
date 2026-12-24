import Link from "next/link";
import { adminCounts } from "@/lib/admin-data";
import { adminOverviewStats } from "@/lib/admin-overview";
import OverviewCharts from "@/components/admin/OverviewCharts";

const stats = [
  ["classes", "Total Classes"],
  ["playlists", "Playlists"],
  ["teachers", "Teachers"],
  ["subjects", "Subjects"],
];

export default async function AdminOverviewPage() {
  const [counts, overview] = await Promise.all([adminCounts(), adminOverviewStats()]);
  const extras = [
    ["/admin/discovery", "Discovery pending", overview.discovery.pending],
    ["/admin/discovery", "Discovery approved", overview.discovery.approved],
    ["/admin/playlists", "Chapter reviews waiting", overview.chapterReviews],
    ["/admin/subjects", "Subjects without thumbnail", overview.missingThumbnails.length],
  ];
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
      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {extras.map(([href, label, value]) => (
          <Link key={label} href={href} className="rounded-xl border border-border bg-surface p-4 hover:border-accent">
            <p className="text-sm text-muted">{label}</p>
            <p className="mt-1 text-2xl font-bold">{value.toLocaleString()}</p>
          </Link>
        ))}
      </div>
      <OverviewCharts stats={overview} />
      {overview.missingThumbnails.length > 0 && (
        <details className="mt-3 rounded-xl border border-border bg-surface p-4">
          <summary className="cursor-pointer font-bold">Thumbnails still to upload</summary>
          <ul className="mt-3 grid gap-1 text-sm sm:grid-cols-2">
            {overview.missingThumbnails.map((subject) => <li key={subject.id}>{subject.name}</li>)}
          </ul>
        </details>
      )}
    </section>
  );
}
