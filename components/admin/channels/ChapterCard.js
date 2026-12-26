import { ChevronDown } from "lucide-react";
import VideoRow from "./VideoRow";

export default function ChapterCard({ heading, count, warning, fields, videos, rowProps }) {
  return (
    <details open className={`group overflow-hidden rounded-xl border bg-surface ${warning ? "border-dashed border-amber-500" : "border-border"}`}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 bg-border/50 px-3 py-2 font-bold">
        {heading} · {count} videos <ChevronDown size={18} className="shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      {fields && <div className="space-y-2 p-3">{fields}</div>}
      <h4 className="border-t border-border px-3 py-2 text-sm font-bold">Video Mapping List</h4>
      <ul>{videos.map((video) => <VideoRow key={video.ytId} video={video} {...rowProps(video)} />)}</ul>
      {!videos.length && <p className="px-3 pb-3 text-sm text-muted">No videos here.</p>}
    </details>
  );
}
