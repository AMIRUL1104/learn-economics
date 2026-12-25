"use client";

import dynamic from "next/dynamic";
import DonutChart from "./DonutChart";

const BarChart = dynamic(() => import("./BarChart"), {
  ssr: false,
  loading: () => <div aria-label="Loading chart" className="h-80 animate-pulse rounded-xl border border-border bg-surface" />,
});

export default function OverviewCharts({ stats }) {
  return (
    <div className="mt-3 grid gap-3 lg:grid-cols-2">
      <BarChart title="Videos per channel" unit="videos" rows={stats.videosPerChannel} />
      <DonutChart title="Channel video share" unit="videos" rows={stats.videosPerChannel} />
      <BarChart title="Videos per subject" unit="videos" rows={stats.videosPerSubject} />
      <BarChart title="Playlists per subject" unit="playlists" rows={stats.playlistsPerSubject} />
      <BarChart title="Subjects by academic year" unit="subjects" rows={stats.years} />
    </div>
  );
}
