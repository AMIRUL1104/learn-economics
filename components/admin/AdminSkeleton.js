const box = "rounded-xl bg-border motion-safe:animate-pulse";
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const cards = (n, className, item) => <div className={`grid gap-3 ${className}`}>{many(n, (i) => <div key={i} className={`${box} ${item}`} />)}</div>;

// One layout per admin page, mirroring the loaded grid.
const LAYOUTS = {
  overview: <>{cards(4, "grid-cols-2 lg:grid-cols-4", "h-28")}<div className="mt-3">{cards(3, "grid-cols-2 lg:grid-cols-3", "h-24")}</div><div className="mt-3">{cards(4, "lg:grid-cols-2", "h-80")}</div></>,
  subjects: cards(8, "grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4", "aspect-video"),
  teachers: cards(8, "grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4", "h-[72px]"),
  playlists: <><div className={`${box} mb-4 h-24`} />{cards(9, "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3", "h-64")}</>,
  classes: <><div className={`${box} mb-4 h-11`} />{cards(10, "grid-cols-2 md:grid-cols-3 xl:grid-cols-5", "h-44")}</>,
  channels: <><div className={`${box} mb-4 h-11`} />{cards(6, "grid-cols-1 lg:grid-cols-2", "h-48")}</>,
  notes: cards(4, "grid-cols-1", "h-32"),
  guide: <div className="max-w-3xl">{cards(4, "grid-cols-1", "h-40")}</div>,
};

export default function AdminSkeleton({ layout }) {
  return (
    <div role="status" aria-label="Loading admin section">
      <div className={`${box} mb-5 h-9 w-44`} />
      {LAYOUTS[layout]}
    </div>
  );
}
