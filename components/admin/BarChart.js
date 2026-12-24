"use client";

import { useState } from "react";

export default function BarChart({ title, rows, unit }) {
  const [all, setAll] = useState(false);
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <article className="min-w-0 rounded-xl border border-border bg-surface p-4">
      <h2 className="font-bold">{title}</h2>
      {!rows.length && <p className="mt-3 text-sm text-muted">Nothing to show yet.</p>}
      <ul className="mt-3 space-y-3">
        {(all ? rows : rows.slice(0, 8)).map((row) => (
          <li key={row.id} className="text-sm">
            <div className="flex justify-between gap-3">
              <span className="min-w-0 break-words">{row.label}</span>
              <span className="shrink-0 font-semibold tabular-nums">{row.value.toLocaleString()}<span className="sr-only"> {unit}</span></span>
            </div>
            <div aria-hidden="true" className="mt-1 h-2 rounded-full bg-bg">
              <div className="h-2 rounded-full bg-accent" style={{ width: `${(row.value / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
      {rows.length > 8 && <button type="button" onClick={() => setAll(!all)} className="mt-3 text-sm font-semibold text-accent">{all ? "Show top 8" : `Show all ${rows.length}`}</button>}
    </article>
  );
}
