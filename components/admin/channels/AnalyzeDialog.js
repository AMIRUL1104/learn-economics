"use client";

import { useEffect, useRef } from "react";
import { Check, Loader2, X } from "lucide-react";

const button = "inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-bg px-4 text-sm font-semibold disabled:opacity-50";
const FETCH = ["pending_fetch", "fetching"];
const OPEN = [...FETCH, "queued", "grouping", "waiting"];
const BADGE = {
  fetching: ["Fetching videos", "border-accent bg-accent/10"], grouping: ["AI processing", "border-accent bg-accent/10"],
  pending_fetch: ["Queued", "border-amber-500/50 bg-amber-500/10"], queued: ["Queued", "border-amber-500/50 bg-amber-500/10"],
  waiting: ["Waiting", "border-amber-500/50 bg-amber-500/10"], failed: ["Failed", "border-rose-500/60 bg-rose-500/10"],
  review: ["Ready for review", "border-emerald-500/50 bg-emerald-500/10"],
};

export default function AnalyzeDialog({ items, running, stopping, message, onPause, onResume, onHide, onReview }) {
  const dialog = useRef(null);
  useEffect(() => { if (!dialog.current.open) dialog.current.showModal(); }, []);

  const count = (list) => items.filter((item) => list.includes(item.status)).length;
  const left = count(OPEN), analyzed = count(["review", "published"]), failed = count(["failed"]);
  const percent = items.length ? Math.round(((items.length - left) / items.length) * 100) : 0;
  const active = count(FETCH) ? 0 : left ? 1 : 2;
  const heading = !left ? "Analysis complete" : running ? "Analyzing playlists…" : "Analysis paused";

  return (
    <dialog ref={dialog} aria-labelledby="analyze-title" onCancel={(event) => { event.preventDefault(); onHide(); }}
      className="m-auto w-[calc(100%-1rem)] max-w-3xl rounded-2xl border border-border bg-surface p-0 text-fg shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm">
      <div className="flex max-h-[85dvh] flex-col gap-3 overflow-y-auto p-3 sm:p-5">
        <div className="flex items-center justify-between">
          <p className="font-semibold">LearnEconomics</p>
          <button type="button" aria-label="Close and run in background" onClick={onHide} className="grid h-11 w-11 place-items-center"><X size={20} /></button>
        </div>
        <div className="text-center">
          <h2 id="analyze-title" className="flex items-center justify-center gap-2 text-2xl font-bold">{heading}{running && left > 0 && <Loader2 className="motion-safe:animate-spin" />}</h2>
          <p role="status" className="text-sm text-emerald-600 dark:text-emerald-400">{analyzed} of {items.length} playlists analyzed, {percent}% processed{failed > 0 && `, ${failed} failed`}</p>
          {!running && left > 0 && <p className="break-words text-sm text-muted">{message}</p>}
        </div>
        <div role="progressbar" aria-label="Processed" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-4 shrink-0 overflow-hidden rounded-full bg-bg">
          <div className="h-full rounded-full bg-gradient-to-r from-accent to-emerald-400 shadow-[0_0_16px_rgb(52_211_153/0.7)] transition-all duration-700" style={{ width: `${percent}%` }} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <section className="rounded-xl border border-border p-3">
            <h3 className="mb-2 font-semibold">Analysis Progress</h3>
            <ol>
              {["Fetch videos", "AI subject & chapter match", "Review ready"].map((name, i) => {
                const done = i < active || !left;
                const now = !done && i === active;
                return (
                  <li key={name} aria-current={now ? "step" : undefined} className="relative flex items-center gap-2 py-3">
                    {i < 2 && <span aria-hidden="true" className={`absolute left-[13px] top-10 h-5 w-0.5 ${done ? "bg-emerald-500" : "bg-border"}`} />}
                    <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border ${done ? "border-emerald-500 text-emerald-500" : now ? "border-accent text-accent" : "border-border text-muted"}`}>
                      {done ? <Check size={16} /> : now && running ? <Loader2 size={16} className="motion-safe:animate-spin" /> : i + 1}
                    </span>
                    <span className={`min-w-0 flex-1 text-sm ${done || now ? "" : "text-muted"}`}>{name}</span>
                    <span className={`rounded-full px-2 py-0.5 text-xs ${done ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : now ? "bg-accent/20" : "bg-bg text-muted"}`}>{done ? "Completed" : now ? (running ? "Active" : "Paused") : "Pending"}</span>
                  </li>
                );
              })}
            </ol>
          </section>
          <section className="rounded-xl border border-border p-3">
            <h3 className="mb-2 font-semibold">Live Playlist Queue</h3>
            <ul className="max-h-64 space-y-2 overflow-y-auto">
              {items.map((item) => {
                const [name, tone] = BADGE[item.status] || [item.status, "border-border"];
                return (
                  <li key={item.id} className={`rounded-lg border p-2 ${tone}`}>
                    <p className="break-words text-sm font-semibold">{item.title}</p>
                    <p className="text-xs">{name} <span className="text-muted">({item.stats?.total ?? "—"} videos, {item.chapters?.length || 0} chapters)</span></p>
                    {item.error && <p className="break-words text-xs text-amber-600 dark:text-amber-400">{item.error}</p>}
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
        <p className="text-xs text-muted">Run in Background hides this window. Stay on this channel page, or processing pauses.</p>
        <div className="flex flex-wrap gap-2 border-t border-border pt-3">
          {running ? <button type="button" className={`${button} !border-rose-500 text-rose-500`} disabled={stopping} onClick={onPause}>{stopping ? "Pausing…" : "Pause"}</button>
            : <button type="button" className={button} disabled={!left} onClick={onResume}>Resume</button>}
          {left > 0 && <button type="button" className={button} onClick={onHide}>Run in Background</button>}
          <button type="button" className={`${button} ml-auto !border-accent !bg-accent text-white`} disabled={running && left > 0} onClick={onReview}>Continue to Review</button>
        </div>
      </div>
    </dialog>
  );
}
