"use client";

import { useState } from "react";

const COLORS = ["#4c5bff", "#d946ef", "#10b981", "#f59e0b", "#06b6d4", "#f43f5e", "#94a3b8"];

export default function DonutChart({ title, rows, unit }) {
  const [active, setActive] = useState("");
  const filled = rows.filter((row) => row.value > 0);
  const rest = filled.slice(6).reduce((sum, row) => sum + row.value, 0);
  const slices = rest ? [...filled.slice(0, 6), { id: "others", label: "Others", value: rest }] : filled;
  const total = slices.reduce((sum, row) => sum + row.value, 0);
  const focus = slices.find((row) => row.id === active);
  let offset = 0;
  return (
    <article className="min-w-0 rounded-xl border border-border bg-surface p-4">
      <h2 className="font-bold">{title}</h2>
      {!total ? <p className="mt-3 text-sm text-muted">Nothing to show yet.</p> : (
        <div className="mt-3 flex flex-col items-center gap-4 sm:flex-row">
          <div className="relative h-44 w-44 shrink-0">
            <svg viewBox="0 0 42 42" role="img" aria-label={`${title}: ${total} ${unit}`} className="h-full w-full -rotate-90">
              {slices.map((row, i) => {
                const share = (row.value / total) * 100;
                const start = offset;
                offset += share;
                return <circle key={row.id} cx="21" cy="21" r="15.9155" fill="none" stroke={COLORS[i]} strokeWidth={active === row.id ? 8 : 6} strokeDasharray={`${share} ${100 - share}`} strokeDashoffset={-start} opacity={active && active !== row.id ? 0.35 : 1} onMouseEnter={() => setActive(row.id)} onMouseLeave={() => setActive("")} onClick={() => setActive(row.id)} />;
              })}
            </svg>
            <p className="pointer-events-none absolute inset-0 grid place-content-center text-center"><span className="text-xl font-bold">{(focus?.value ?? total).toLocaleString()}</span><span className="text-xs text-muted">{focus ? `${Math.round((focus.value / total) * 100)}%` : unit}</span></p>
          </div>
          <ul className="w-full min-w-0 space-y-1 text-sm">
            {slices.map((row, i) => (
              <li key={row.id}><button type="button" aria-pressed={active === row.id} onClick={() => setActive(active === row.id ? "" : row.id)} className="flex w-full items-center gap-2 rounded px-1 py-1 text-left hover:bg-bg">
                <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full" style={{ background: COLORS[i] }} />
                <span className="min-w-0 flex-1 truncate">{row.label}</span><span className="tabular-nums">{row.value.toLocaleString()}</span>
              </button></li>
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}
