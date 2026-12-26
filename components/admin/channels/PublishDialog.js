"use client";

import { useEffect, useRef } from "react";
import { Check, Clock, Loader2, TriangleAlert } from "lucide-react";

const button = "inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-bg px-5 text-sm font-semibold disabled:opacity-50";
const TONE = {
  published: "border-emerald-500/40 bg-emerald-500/10",
  processing: "border-accent bg-accent/10",
  failed: "border-rose-500/60 bg-rose-500/10",
  queued: "border-transparent",
};
const ICON = {
  published: [Check, "Published", "text-emerald-600 dark:text-emerald-400"],
  processing: [Loader2, "Publishing", "text-accent motion-safe:[&>svg]:animate-spin"],
  failed: [TriangleAlert, "Failed", "text-rose-600 dark:text-rose-400"],
  queued: [Clock, "Queued", "text-muted"],
};

export default function PublishDialog({ rows, running, stopping, onPause, onResume, onRetry, onClose }) {
  const dialog = useRef(null);
  const active = useRef(null);
  useEffect(() => { if (!dialog.current.open) dialog.current.showModal(); }, []);
  useEffect(() => { active.current?.scrollIntoView({ block: "nearest" }); }, [rows]);
  // Leaving the page stops the queue, so ask first.
  useEffect(() => {
    if (!running) return undefined;
    const warn = (event) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [running]);

  const count = (state) => rows.filter((row) => row.state === state).length;
  const done = count("published"), failed = count("failed"), queued = count("queued");
  const percent = Math.round((done / rows.length) * 100);
  const heading = running ? "Publishing playlists…" : queued ? "Publishing paused" : failed ? "Finished with errors" : "All published";

  return (
    <dialog ref={dialog} aria-labelledby="publish-title" onCancel={(event) => { event.preventDefault(); if (!running) onClose(); }}
      className="m-auto w-[calc(100%-1rem)] max-w-xl overflow-visible rounded-2xl bg-gradient-to-br from-emerald-400 to-accent p-px text-fg shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm">
      <div className="flex max-h-[85dvh] flex-col gap-3 rounded-2xl bg-surface p-3 sm:p-5">
        <div>
          <h2 id="publish-title" className="text-2xl font-bold">{heading}</h2>
          <p role="status" className="text-sm text-muted">{done} of {rows.length} playlists published</p>
        </div>
        <div role="progressbar" aria-label="Published" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="relative h-6 shrink-0 overflow-hidden rounded-full bg-bg">
          <div className="h-full bg-gradient-to-r from-emerald-500 to-accent transition-all duration-500" style={{ width: `${percent}%` }} />
          <span className="absolute inset-0 grid place-items-center text-xs font-bold">{percent}%</span>
        </div>
        <ul className="flex flex-wrap justify-center gap-2 text-sm font-semibold">
          <li className="rounded-full border border-emerald-500 px-3 py-1 text-emerald-600 dark:text-emerald-400">Published: {done}</li>
          <li className="rounded-full border border-accent px-3 py-1">Processing: {count("processing")}</li>
          <li className="rounded-full border border-rose-500 px-3 py-1 text-rose-600 dark:text-rose-400">Failed: {failed}</li>
        </ul>
        <h3 className="text-sm font-semibold">Live item queue</h3>
        <ul className="min-h-24 space-y-1 overflow-y-auto rounded-xl border border-border p-1">
          {rows.map((row) => {
            const [Icon, name, color] = ICON[row.state];
            return (
              <li key={row.id} ref={row.state === "processing" ? active : null} className={`flex flex-wrap items-center gap-2 rounded-lg border p-2 ${TONE[row.state]}`}>
                <span className={`flex w-28 shrink-0 items-center gap-1.5 text-xs font-semibold ${color}`}><Icon size={16} />{name}</span>
                <div className="min-w-0 flex-1 basis-40">
                  <p className="break-words text-sm">{row.title}</p>
                  <p className="text-xs text-muted">{row.videos} videos</p>
                  {row.error && <p className="break-words text-xs text-rose-600 dark:text-rose-400">{row.error}</p>}
                </div>
                {row.state === "failed" && <button type="button" className={button} disabled={running} onClick={() => onRetry(row.id)}>Retry</button>}
              </li>
            );
          })}
        </ul>
        <div className="flex justify-between gap-2">
          {running ? <button type="button" className={button} disabled={stopping} onClick={onPause}>{stopping ? "Pausing after current…" : "Pause"}</button>
            : <button type="button" className={button} disabled={!queued} onClick={onResume}>Resume</button>}
          <button type="button" className={`${button} !border-accent !bg-accent text-white`} disabled={running} onClick={onClose}>Done</button>
        </div>
      </div>
    </dialog>
  );
}
