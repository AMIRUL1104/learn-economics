"use client";

import { useEffect, useRef, useState } from "react";
import { formatDateTime, nextWork, summarizeItems } from "@/lib/channel-ui.mjs";

const STAGES = [["fetch", "Fetch videos"], ["subject", "Match subject"], ["group", "Group chapters"], ["done", "Review"]];

export default function ImportStatus({ items, counts, log, running, message, onClearLog }) {
  const [open, setOpen] = useState(true);
  const work = nextWork(items);
  const remaining = work.counts.fetch + work.counts.queued;
  const total = useRef(0);
  total.current = running ? Math.max(total.current, remaining) : 0;
  const percent = total.current ? Math.round(((total.current - remaining) / total.current) * 100) : 0;
  const report = summarizeItems(items, counts);
  useEffect(() => { if (log.length) setOpen(true); }, [log[0]?.at]);

  return (
    <div className="my-3 space-y-3">
      <section aria-label="Progress" className="rounded-xl border border-border bg-surface p-3">
        <ol className="grid grid-cols-2 gap-2 text-xs font-semibold sm:grid-cols-4">
          {STAGES.map(([key, label]) => (
            <li key={key} aria-current={running && work.stage === key ? "step" : undefined}
              className={`rounded-lg border px-2 py-2 text-center transition-all duration-500 ${running && work.stage === key ? "border-accent text-accent motion-safe:animate-pulse" : "border-border text-muted"}`}>{label}</li>
          ))}
        </ol>
        <p role="status" className="mt-2 break-words text-sm">{running && work.title ? `Working on: ${work.title}` : message}</p>
        {running && <div role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="mt-2 h-2 rounded-full bg-bg"><div className="h-2 rounded-full bg-accent transition-all duration-700" style={{ width: `${percent}%` }} /></div>}
        <p className="mt-2 text-xs text-muted">To fetch {work.counts.fetch} · Queued {work.counts.queued} · Review {work.counts.review} · Waiting {work.counts.waiting} · Failed {work.counts.failed}</p>
      </section>
      {!open ? <button type="button" onClick={() => setOpen(true)} className="text-sm font-semibold text-accent">Show report</button> : (
        <section aria-label="Report" className="rounded-xl border border-border bg-surface p-3">
          <div className="flex items-center justify-between gap-2"><h2 className="font-bold">Report</h2><button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-border px-3 py-1 text-sm">Dismiss</button></div>
          <dl className="mt-2 grid grid-cols-2 gap-2 text-sm sm:grid-cols-5">
            {report.rows.map(([label, value]) => <div key={label}><dt className="text-xs text-muted">{label}</dt><dd className="font-semibold">{value}</dd></div>)}
          </dl>
          {report.errors.length > 0 && <ul className="mt-2 text-xs text-amber-500">{report.errors.map((error, i) => <li key={i} className="break-words">{error}</li>)}</ul>}
          {log.length > 0 && <details className="mt-2 text-sm" open>
            <summary className="cursor-pointer font-semibold">Activity (this browser)</summary>
            <ul className="mt-1 max-h-48 space-y-1 overflow-y-auto">{log.map((entry, i) => <li key={i} className="break-words"><span className="text-xs text-muted">{formatDateTime(entry.at)} </span>{entry.text}</li>)}</ul>
            <button type="button" onClick={onClearLog} className="mt-1 text-xs text-muted underline">Clear activity</button>
          </details>}
        </section>
      )}
    </div>
  );
}
