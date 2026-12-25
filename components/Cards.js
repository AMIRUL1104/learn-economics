import Link from "next/link";
import { Eye } from "lucide-react";
import { fmtCount, fmtDur, thumb } from "@/lib/util";

export function Empty({ children }) {
  return <p className="py-16 text-center text-xl font-bold bg-gradient-to-r from-sky-500 via-violet-500 to-rose-500 bg-clip-text text-transparent">{children || "Nothing here yet. Check back soon ✨"}</p>;
}
export function Grid({ children, kind = "subjects" }) {
  const classes = kind === "classes"
    ? "grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4"
    : "grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5 xl:grid-cols-5";
  return <div className={classes}>{children}</div>;
}
const SUBJECT_ICONS = ["📊", "💹", "📈", "🧮", "🏦", "🌐", "📉", "💰", "📚", "⚖️", "🛒", "🌍", "🧾", "💱", "🏛️", "📐", "🪙", "🗺️", "🔍", "🧠"];
export function withDistinctSubjectIcons(subjects) {
  const used = new Set();
  return subjects.map((s, index) => {
    let icon = s.icon;
    if (!icon || icon === "📘" || used.has(icon)) icon = SUBJECT_ICONS.find((candidate) => !used.has(candidate)) || SUBJECT_ICONS[index % SUBJECT_ICONS.length];
    used.add(icon);
    return { ...s, icon };
  });
}
export function SubjectCard({ s, n, index = 0, priority = false }) {
  const icon = s.icon || SUBJECT_ICONS[index % SUBJECT_ICONS.length];
  return (
    <Link href={`/subject/${s.slug}`} className="group relative block h-full min-w-0 overflow-hidden rounded-2xl border border-border bg-surface transition hover:border-accent hover:shadow-lg">
      {s.imageUrl ? (
        <div className="relative aspect-video w-full">
          <img src={s.imageUrl} alt={s.name} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} decoding="async" className="h-full w-full object-cover" />
        </div>
      ) : (
        <div className="relative flex aspect-video w-full flex-col justify-between gap-3 p-3 text-white [text-shadow:0_1px_3px_rgb(0_0_0/0.35)] md:p-5"
          style={{ background: `linear-gradient(135deg, ${s.color || "#4c5bff"}, ${s.color || "#4c5bff"}aa)` }}>
          <span className="text-3xl">{icon}</span>
          <h3 className="pr-1 text-lg font-bold leading-tight">{s.name}</h3>
          {n === 0 && <span className="absolute right-3 top-3 rounded-full bg-black/20 px-2 py-1 text-xs font-semibold">Coming Soon</span>}
        </div>
      )}
    </Link>
  );
}
export function PlaylistCard({ p, priority = false }) {
  const lang = { "বাংলা": "Bengali" }[p.lang] || p.lang;
  return (
    <Link href={`/playlist/${p.id}`} className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface transition hover:border-accent">
      <div className="relative aspect-video bg-bg">
        <img src={thumb(p.first)} alt="" loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} decoding="async" className="h-full w-full object-cover" />
        <span className="absolute right-2 top-2 rounded-lg bg-black/70 px-2 py-0.5 text-sm font-bold text-white">{p.count} classes</span>
      </div>
      <div className="flex flex-1 flex-col p-3 md:p-4">
        <h3 className="line-clamp-2 font-bold leading-snug">{p.title}</h3>
        <p className="mt-1 text-sm text-muted">{p.channel?.name || p.teacher?.name || "—"}</p>
        <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
          {p.subject && <span className="rounded-full px-2 py-0.5 text-white" style={{ background: p.subject.color }}>{p.subject.name}</span>}
          {lang && <span className="rounded-full border border-border px-2 py-0.5">{lang}</span>}
          {p.views > 0 && <span className="inline-flex items-center gap-1 text-muted"><Eye size={14} />{fmtCount(p.views)}</span>}
        </div>
      </div>
    </Link>
  );
}
export function ClassCard({ c, priority = false }) {
  return (
    <Link href={`/watch/${c.playlistId}/${c.id}`} className="group flex h-full flex-col">
      <div className="relative aspect-video overflow-hidden rounded-xl border border-border bg-surface">
        <img src={thumb(c.ytId)} alt="" loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} decoding="async" className="h-full w-full object-cover transition group-hover:scale-105" />
        <span className="absolute bottom-2 left-2 flex gap-1 text-xs">{c.notePdfUrl && <b className="rounded bg-black/70 px-1.5 py-0.5 text-white">📄</b>}{c.infographicUrls?.length > 0 && <b className="rounded bg-black/70 px-1.5 py-0.5 text-white">🖼</b>}</span>
        {c.duration > 0 && <span className="absolute bottom-2 right-2 rounded bg-black/80 px-1.5 py-0.5 text-xs font-semibold text-white">{fmtDur(c.duration)}</span>}
      </div>
      <h3 className="mt-3 line-clamp-2 font-semibold leading-snug">{c.title}</h3>
      <p className="mt-1 flex items-center gap-1 line-clamp-1 text-sm text-muted">{c.channel?.name || c.teacher?.name || c.subject?.name}{c.views > 0 && <><span>·</span><Eye size={14} />{fmtCount(c.views)}</>}</p>
      <p className="line-clamp-1 text-xs text-muted">{c.playlistTitle}</p>
    </Link>
  );
}
