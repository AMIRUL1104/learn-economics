"use client";

import { useState } from "react";
import { thumb } from "@/lib/util";
import Spinner from "./Spinner";

const input = "w-full rounded-lg border border-border bg-surface px-3 py-2";

export default function ChapterReview({ split, onApproved, onCancel }) {
  const [chapters, setChapters] = useState(split.chapters);
  const [assignments, setAssignments] = useState(() => Object.fromEntries(split.videos.map((video) => [video.ytId, video.chapter])));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const inChapter = (key) => split.videos.filter((video) => assignments[video.ytId] === key);
  const label = (key) => key ? `Chapter ${chapters.findIndex((chapter) => chapter.key === key) + 1}` : "Extra / Unassigned";
  const sections = [...chapters, { key: "" }];
  const assigned = split.videos.length - inChapter("").length;

  function addChapter() {
    const next = Math.max(0, ...chapters.map((chapter) => Number(chapter.key.slice(1)) || 0)) + 1;
    setChapters([...chapters, { key: `c${next}`, title: "", playlistId: "" }]);
  }

  async function approve() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/chapter-splits/${split.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chapters, assignments }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not approve chapters");
      await onApproved(result);
    } catch (approveError) {
      setError(approveError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h2 className="break-words text-lg font-bold">Review chapters: {split.playlistTitle}</h2>
      <p className="mt-1 text-sm text-muted">These videos are not imported or moved until you approve. Extra videos go to a hidden draft playlist.</p>
      <ul aria-label="Videos per chapter" className="my-4 flex flex-wrap gap-2">
        {sections.map(({ key }) => <li key={key} className="chip">{label(key)}: {inChapter(key).length} videos</li>)}
      </ul>

      {sections.map((chapter) => (
        <section key={chapter.key} className={`mb-4 rounded-xl border bg-surface p-3 ${chapter.key ? "border-border" : "border-dashed border-amber-500"}`}>
          {chapter.key ? (
            <label className="block text-sm font-semibold">
              {label(chapter.key)} title{chapter.playlistId ? " (existing playlist)" : ""}
              <input
                value={chapter.title}
                disabled={Boolean(chapter.playlistId)}
                onChange={(event) => setChapters(chapters.map((item) => item.key === chapter.key ? { ...item, title: event.target.value } : item))}
                className={`${input} mt-1 font-normal`}
              />
            </label>
          ) : <h3 className="font-bold">Extra / Unassigned videos</h3>}
          <ul className="mt-3 space-y-3">
            {inChapter(chapter.key).map((video) => (
              <li key={video.ytId} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 gap-3">
                  <img src={thumb(video.ytId)} alt="" loading="lazy" className="aspect-video w-24 shrink-0 self-start rounded-lg object-cover" />
                  <div className="min-w-0">
                    <p className="line-clamp-2 break-words text-sm font-semibold">{video.title}</p>
                    <p className={`mt-1 text-xs ${chapter.key ? "text-muted" : "text-amber-500"}`}>{label(chapter.key)}</p>
                  </div>
                </div>
                <select
                  aria-label={`Chapter for ${video.title}`}
                  value={assignments[video.ytId]}
                  onChange={(event) => setAssignments({ ...assignments, [video.ytId]: event.target.value })}
                  className={`${input} text-sm sm:w-52`}
                >
                  {sections.map((option) => <option key={option.key} value={option.key}>{option.key ? `${label(option.key)}: ${option.title}` : label("")}</option>)}
                </select>
              </li>
            ))}
            {!inChapter(chapter.key).length && <li className="text-sm text-muted">No videos here.</li>}
          </ul>
        </section>
      ))}

      {error && <p role="alert" className="mb-3 text-sm text-rose-500">{error}</p>}
      <div className="sticky bottom-0 flex flex-wrap gap-2 border-t border-border bg-bg py-3" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
        <button type="button" disabled={busy || (!assigned && !chapters.some((chapter) => chapter.playlistId))} onClick={approve} className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 font-semibold text-white disabled:opacity-50">
          {busy && <Spinner label="Approving" size={16} />}Approve chapters
        </button>
        <button type="button" disabled={busy} onClick={addChapter} className="rounded-lg border border-border px-4 py-2 font-semibold">Add chapter</button>
        <button type="button" disabled={busy} onClick={onCancel} className="rounded-lg border border-border px-4 py-2 font-semibold">Review later</button>
      </div>
    </div>
  );
}
