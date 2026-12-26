// `tiles` are [label, value, total]. A bar is drawn only when the value is a share of a real total.
export default function StatTiles({ tiles }) {
  return (
    <dl className="my-3 grid grid-cols-2 gap-2 md:grid-cols-5">
      {tiles.map(([label, value, total]) => (
        <div key={label} className="rounded-xl border border-border bg-surface p-3 last:col-span-2 md:last:col-span-1">
          <dt className="text-xs text-muted">{label}</dt>
          <dd className="text-2xl font-bold tabular-nums">{value}</dd>
          {total > 0 && <div aria-hidden="true" className="mt-1 h-1.5 rounded-full bg-bg"><div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (value / total) * 100)}%` }} /></div>}
        </div>
      ))}
    </dl>
  );
}
