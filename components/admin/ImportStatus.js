"use client";

import { useEffect, useRef, useState } from "react";
import { formatDateTime, nextWork, summarizeItems } from "@/lib/channel-ui.mjs";

const STAGES = ["Fetch", "Analyze", "Review", "Publish"];

export default function ImportStatus({ items, counts, log, running, message, onClearLog }) {
  const [open, setOpen] = useState(true);
  const work = nextWork(items);
  const remaining = work.counts.fetch + work.counts.queued;
  const total = useRef(0);
  total.current = running ? Math.max(total.current, remaining) : 0;
  const percent = total.current ? Math.round(((total.current - remaining) / total.current) * 100) : 0;
  const report = summarizeItems(items, counts);
  const step = work.stage === "fetch" ? 0 : work.stage !== "done" ? 1 : items.some((i) => i.status === "published") && !work.counts.review ? 3 : 2;
  useEffect(() => { if (log.length) setOpen(true); }, [log[0]?.at]);

  return (
    <div className="my-3 space-y-3">
      <section aria-label="Progress" className="rounded-xl border border-border bg-surface p-3">
        <p className="text-sm font-semibold sm:hidden">Step {step + 1} of 4: {STAGES[step]}</p>
        <ol className="hidden grid-cols-4 gap-2 text-sm font-semibold sm:grid">
          {STAGES.map((name, i) => (
            <li key={name} aria-current={i === step ? "step" : undefined}
              className={`border-t-4 pt-2 ${i === step ? "border-accent" : i < step ? "border-accent/50 text-muted" : "border-border text-muted"}`}>{i + 1}. {name}</li>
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
            {report.rows.map(([label, value]) => <div key={label} className="rounded-lg border border-border bg-bg p-2"><dt className="text-xs text-muted">{label}</dt><dd className="text-xl font-bold tabular-nums">{value}</dd></div>)}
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
