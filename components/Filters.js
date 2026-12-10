import Link from "next/link";
export default function Filters({ base, params, groups }) {
  const href = (mut) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) p.set(k, String(v));
    mut(p);
    const s = p.toString();
    return s ? `${base}?${s}` : base;
  };
  return (
    <div className="mb-6 flex flex-wrap gap-x-6 gap-y-3">
      {groups.filter((g) => g.opts.length).map((g) => {
        const none = !g.opts.some((o) => params[o.key] === o.v);
        return (
          <div key={g.label} className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted">{g.label}:</span>
            <Link href={href((p) => g.opts.forEach((o) => p.delete(o.key)))} className={`chip ${none ? "chip-on" : ""}`}>All</Link>
            {g.opts.map((o) => {
              const on = params[o.key] === o.v;
              return <Link key={o.key + o.v} href={href((p) => (on ? p.delete(o.key) : p.set(o.key, o.v)))} className={`chip ${on ? "chip-on" : ""}`}>{o.l}</Link>;
            })}
          </div>
        );
      })}
    </div>
  );
}
