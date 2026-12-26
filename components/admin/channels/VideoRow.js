import { thumb } from "@/lib/util";
import { uniqueFlags } from "@/lib/review-rules.mjs";

const select = "min-h-11 w-full min-w-0 rounded-lg border border-border bg-bg px-2 text-sm";
const badge = "rounded-md bg-emerald-500/15 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400";

export default function VideoRow({ video, chapters, chapterName, onChange }) {
  const skipped = video.action === "skip";
  return (
    <li className="flex gap-1 border-t border-border py-2 pr-2">
      <label className="grid h-11 w-11 shrink-0 place-items-center">
        <input type="checkbox" aria-label={`Include ${video.title}`} checked={!skipped} onChange={() => onChange({ action: skipped ? "include" : "skip" })} className="h-5 w-5 accent-[rgb(var(--accent))]" />
      </label>
      <div className="flex min-w-0 flex-1 flex-col gap-2 lg:flex-row lg:items-center">
        <div className={`flex min-w-0 flex-1 gap-2 ${skipped ? "opacity-50" : ""}`}>
          <img src={thumb(video.ytId)} alt="" loading="lazy" className="hidden aspect-video w-20 self-start rounded-md object-cover sm:block" />
          <div className="min-w-0">
            <p className="line-clamp-2 break-words text-sm font-semibold">{video.title}</p>
            <p className="mt-1 flex flex-wrap gap-1">
              {uniqueFlags(video.flags).map((flag) => <a key={flag.type} href={flag.href} target="_blank" rel="noreferrer" className={badge}>{flag.label}</a>)}
              {video.foreign && <span className={badge}>Other channel: {video.ownerTitle}</span>}
            </p>
          </div>
        </div>
        <select aria-label={`Action for ${video.title}`} value={video.action} onChange={(event) => onChange({ action: event.target.value })} className={`${select} lg:w-32`}>
          <option value="include">Include</option>
          {video.flags.some((flag) => flag.type === "live") && <option value="reuse">Reuse notes</option>}
          <option value="skip">Skip</option>
        </select>
        {chapters.length > 0 && (
          <select aria-label={`Chapter for ${video.title}`} value={video.chapter} onChange={(event) => onChange({ chapter: event.target.value })} className={`${select} lg:w-60`}>
            <option value="">Extra / Unassigned</option>
            {chapters.map((chapter, index) => <option key={chapter.key} value={chapter.key}>Chapter {index + 1}: {chapterName(chapter)}</option>)}
          </select>
        )}
      </div>
    </li>
  );
}
