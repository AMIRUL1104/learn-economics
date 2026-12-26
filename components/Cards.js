import { yearLabel } from "@/lib/years.mjs";
import Link from "next/link";
import { Eye } from "lucide-react";
import { fmtCount, fmtDur, thumb } from "@/lib/util";

export function Empty({ children }) {
  return <p className="py-16 text-center text-xl font-bold bg-gradient-to-r from-sky-500 via-violet-500 to-rose-500 bg-clip-text text-transparent">{children || "Nothing here yet. Check back soon ✨"}</p>;
}
export function Grid({ children, kind = "subjects" }) {
  const classes = kind === "classes" || kind === "playlists"
    ? "grid grid-cols-2 gap-x-3 gap-y-5 md:grid-cols-3 lg:grid-cols-4"
    : kind === "home-subjects"
      ? "grid grid-cols-2 gap-3 md:grid-cols-4"
    : kind === "channels"
      ? "grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4"
      : "grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5";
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
export function SubjectCard({ s, n, index = 0, priority = false, compact = false }) {
  const icon = s.icon || SUBJECT_ICONS[index % SUBJECT_ICONS.length];
  return (
    <Link href={`/subject/${s.slug}`} className="group relative block h-full min-w-0 overflow-hidden rounded-2xl border border-border bg-surface transition hover:border-accent hover:shadow-lg">
      {s.imageUrl ? (
        <div className="relative aspect-video w-full">
          <img src={s.imageUrl} alt={s.name} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} decoding="async" className="h-full w-full object-cover" />
          {n === 0 && <span className="absolute right-2 top-2 rounded-full bg-black/70 px-2 py-1 text-xs font-semibold text-white">Coming Soon</span>}
        </div>
      ) : (
        <div className={`relative flex aspect-video w-full flex-col justify-between text-white [text-shadow:0_1px_3px_rgb(0_0_0/0.35)] md:p-5 ${compact ? "gap-1 p-1.5" : "gap-3 p-3"}`}
          style={{ background: `linear-gradient(135deg, ${s.color || "#4c5bff"}, ${s.color || "#4c5bff"}aa)` }}>
          <span className={compact ? "text-lg leading-none md:text-3xl md:leading-normal" : "text-3xl"}>{icon}</span>
          <h3 className={`pr-1 font-bold leading-tight ${compact ? "line-clamp-2 break-words text-sm md:text-lg" : "text-lg"}`}>{s.name}</h3>
          {n === 0 && <span className="absolute right-3 top-3 rounded-full bg-black/20 px-2 py-1 text-xs font-semibold">Coming Soon</span>}
        </div>
      )}
    </Link>
  );
}
// All years and extra subjects; wraps instead of truncating.
function TagLine({ item }) {
  const text = [yearLabel(item.years), ...(item.extraSubjects || []).map((name) => `+ ${name}`)].filter(Boolean).join(" · ");
  return text ? <p className="mt-0.5 break-words text-xs text-muted">{text}</p> : null;
}

export function PlaylistCard({ p, priority = false }) {
  const lang = { "বাংলা": "Bengali" }[p.lang] || p.lang;
  return (
    <Link href={`/playlist/${p.id}`} className="group flex h-full min-w-0 flex-col rounded-xl border border-border card-surface p-1.5 pb-2.5 transition hover:border-accent">
      <div className="relative aspect-video overflow-hidden rounded-lg bg-bg">
        <img src={thumb(p.first)} alt="" loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} decoding="async" className="h-full w-full object-cover transition group-hover:scale-105" />
        <span className="absolute bottom-2 right-2 rounded bg-black/80 px-1.5 py-0.5 text-xs font-semibold text-white">{p.count} Classes</span>
      </div>
      <h3 className="mt-3 line-clamp-2 break-words font-semibold leading-snug">{p.title}</h3>
      <p className="mt-1 flex min-w-0 items-center gap-1 text-sm text-muted"><span className="truncate">{p.channel?.name || p.teacher?.name || "—"}</span>{p.views > 0 && <><span>·</span><Eye size={14} className="shrink-0" />{fmtCount(p.views)}</>}</p>
      <p className="truncate text-xs text-muted">{[p.subject?.name, lang].filter(Boolean).join(" · ")}</p>
      <TagLine item={p} />
    </Link>
  );
}
export function ClassCard({ c, priority = false }) {
  return (
    <Link href={`/watch/${c.playlistId}/${c.id}`} className="group flex h-full min-w-0 flex-col rounded-xl border border-border card-surface p-1.5 pb-2.5 transition hover:border-accent">
      <div className="relative aspect-video overflow-hidden rounded-lg bg-bg">
        <img src={thumb(c.ytId)} alt="" loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} decoding="async" className="h-full w-full object-cover transition group-hover:scale-105" />
        <span className="absolute bottom-2 left-2 flex gap-1 text-xs">{c.notePdfUrl && <b className="rounded bg-black/70 px-1.5 py-0.5 text-white">📄</b>}{c.infographicUrls?.length > 0 && <b className="rounded bg-black/70 px-1.5 py-0.5 text-white">🖼</b>}</span>
        {c.duration > 0 && <span className="absolute bottom-2 right-2 rounded bg-black/80 px-1.5 py-0.5 text-xs font-semibold text-white">{fmtDur(c.duration)}</span>}
      </div>
      <h3 className="mt-3 line-clamp-2 font-semibold leading-snug">{c.title}</h3>
      <p className="mt-1 flex items-center gap-1 line-clamp-1 text-sm text-muted">{c.channel?.name || c.teacher?.name || c.subject?.name}{c.views > 0 && <><span>·</span><Eye size={14} />{fmtCount(c.views)}</>}</p>
      <TagLine item={c} />
      <p className="line-clamp-1 text-xs text-muted">{c.playlistTitle}</p>
    </Link>
  );
}
