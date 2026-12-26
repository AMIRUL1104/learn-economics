import { TriangleAlert } from "lucide-react";
import TagFields from "../TagFields";
import ChapterCard from "./ChapterCard";
import { isProvisionalTitle, liveDuplicates, needsTitle, publishBlockers } from "@/lib/review-rules.mjs";

const button = "inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-bg px-4 text-sm font-semibold disabled:opacity-50";
const pill = "rounded-full px-3 py-1 text-xs font-semibold";

export default function PlaylistDetail({ detail, subjects, editable, running, titles, setTitles, patch, onAnalyze, fixButton }) {
  const { chapters, videos } = detail;
  const inDb = videos.filter((v) => v.flags.some((f) => f.type === "live")).length;
  const skipped = videos.filter((v) => v.action === "skip").length;
  const chapterName = (c) => (needsTitle(c, detail.title) ? "(no real title)" : c.title);
  const keep = ({ key, title, source }) => ({ key, title, source });
  const rows = (video) => ({ chapters, chapterName, onChange: (change) => patch({ videos: { [video.ytId]: change } }) });
  const extra = videos.filter((v) => !chapters.some((c) => c.key === v.chapter));

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <span className={`${pill} bg-emerald-500/15 text-emerald-700 dark:text-emerald-400`}>{chapters.length} Chapters</span>
        <span className={`${pill} bg-accent/15`}>{inDb} in DB</span>
        <span className={`${pill} bg-amber-500/15 text-amber-700 dark:text-amber-400`}>{skipped} Skipped</span>
        {detail.skippedYtIds.length > 0 && <span className="self-center text-xs text-muted">{detail.skippedYtIds.length} rejected or skipped video(s) saved</span>}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {!["published", "publishing"].includes(detail.status) && <button type="button" className={button} disabled={running} onClick={onAnalyze}>{chapters.length ? "Re-run Analyze" : "Analyze"}</button>}
        {!["published", "review_later", "dismissed"].includes(detail.status) && <button type="button" className={button} onClick={() => patch({ later: true })}>Review Later</button>}
        {editable && videos.length > 0 && <button type="button" className={button} onClick={() => patch({ chapters: [...chapters, { key: `c${Math.max(0, ...chapters.map((c) => Number(c.key.slice(1)) || 0)) + 1}`, title: "" }] })}>Add Chapter</button>}
        {["dismissed", "review_later"].includes(detail.status)
          ? <button type="button" className={button} onClick={() => patch({ restore: true })}>Restore</button>
          : <button type="button" className={button} onClick={() => patch({ dismiss: true })}>Dismiss</button>}
        {detail.playlistId && <a className={button} href={`/admin/classes?playlistId=${detail.playlistId}`}>Open playlist</a>}
        {detail.playlistId && <a className={button} href={`/admin/playlists/${detail.playlistId}/reanalyze`}>Re-analyze</a>}
      </div>
      {editable && publishBlockers(detail).map((entry) => (
        <div key={entry.code} className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-500 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-400">
          <TriangleAlert size={18} className="shrink-0" />
          <p className="min-w-0 flex-1 basis-40 break-words">{entry.blocking ? "Blocks publishing: " : "Warning: "}{entry.message}</p>
          {entry.fix !== "open" && fixButton({ ...entry, id: detail.id })}
        </div>
      ))}
      {!editable && liveDuplicates(videos).length > 0 && <p className="text-xs text-muted">Analyze or restore this item to change duplicate handling.</p>}
      <fieldset disabled={!editable} className="min-w-0 space-y-3">
        {chapters.map((chapter, index) => {
          const draftKey = `${detail.id}:${chapter.key}`;
          const saved = isProvisionalTitle(chapter.title) && needsTitle(chapter, detail.title) ? "" : chapter.title;
          const missing = needsTitle(chapter, detail.title);
          const list = videos.filter((v) => v.chapter === chapter.key);
          return (
            <ChapterCard key={draftKey} heading={`Chapter ${index + 1}`} count={list.length} warning={missing} videos={list} rowProps={rows} fields={<>
              <input aria-label={`Chapter ${index + 1} title`} value={titles[draftKey] ?? saved} placeholder={`Chapter ${index + 1} (admin preview only)`} className="min-h-11 w-full rounded-lg border border-border bg-bg px-3 text-sm"
                onChange={(event) => setTitles((current) => ({ ...current, [draftKey]: event.target.value }))}
                onBlur={async () => {
                  const value = titles[draftKey];
                  if (value === undefined) return;
                  if (value !== saved) await patch({ chapters: chapters.map((c) => c.key === chapter.key ? { key: c.key, title: value } : c) });
                  setTitles(({ [draftKey]: _, ...rest }) => rest);
                }} />
              <p className={`text-xs ${missing ? "text-amber-600 dark:text-amber-400" : "text-muted"}`}>{missing ? "No real title yet. The number is an admin preview and is never published." : chapter.source === "ai" ? "AI suggestion: edit it, or publish to confirm." : "Real title: will be published."}</p>
              <TagFields label={`Chapter ${index + 1}`} subjects={subjects} value={{ ...chapter, subjectId: chapter.subjectId || detail.subjectId }}
                onChange={(tags) => patch({ chapters: chapters.map((c) => c.key === chapter.key ? { ...keep(c), ...tags } : keep(c)) })} />
              {chapters.length > 1 && <button type="button" className={button} onClick={() => patch({ chapters: chapters.map((c) => ({ ...keep(c), subjectId: chapter.subjectId || detail.subjectId, relatedSubjectIds: chapter.relatedSubjectIds || [], years: chapter.years || [] })) })}>Copy these tags to all chapters</button>}
            </>} />
          );
        })}
        {extra.length > 0 && <ChapterCard heading={chapters.length ? "Extra / Unassigned" : "Videos (not grouped yet)"} count={extra.length} warning videos={extra} rowProps={rows} />}
      </fieldset>
    </>
  );
}
