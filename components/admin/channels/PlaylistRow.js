import { ChevronDown, ChevronRight } from "lucide-react";
import { yearLabel } from "@/lib/years.mjs";

const TONES = {
  review: "border-amber-500/50 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  published: "border-emerald-500/50 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  failed: "border-rose-500/50 bg-rose-500/10 text-rose-600 dark:text-rose-400",
};

export default function PlaylistRow({ item, status, subjects, error, open, checked, onCheck, onToggle, children }) {
  const Icon = open ? ChevronDown : ChevronRight;
  const names = [item.subjectId, ...(item.relatedSubjectIds || [])].map((id) => subjects.find((s) => s.id === id)?.name).filter(Boolean);
  const tags = [...new Set([...names, yearLabel(item.years)].filter(Boolean))];
  return (
    <li className={`rounded-xl border bg-surface p-3 ${open ? "border-accent" : "border-border"}`}>
      <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
        <label className="grid h-11 w-11 shrink-0 place-items-center"><input type="checkbox" aria-label={`Select ${item.title}`} checked={checked} onChange={onCheck} className="h-5 w-5 accent-[rgb(var(--accent))]" /></label>
        <span className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${TONES[item.status] || "border-border text-muted"}`}>{status}</span>
        <div className="order-1 min-w-0 basis-full sm:order-none sm:flex-1 sm:basis-0">
          <h2 className="break-words font-semibold">{item.title}</h2>
          <p className="text-xs text-muted">{item.stats?.total ?? "—"} videos, {item.chapters?.length || 0} chapters{!names.length && ", subject not set"}</p>
          {tags.length > 0 && <ul className="mt-1 flex flex-wrap gap-1">{tags.map((tag) => <li key={tag} className="rounded-md bg-bg px-2 py-0.5 text-xs">{tag}</li>)}</ul>}
          {error && <p className="break-words text-xs text-amber-500">{error}</p>}
        </div>
        <button type="button" aria-expanded={open} onClick={onToggle} className="order-2 inline-flex min-h-11 w-full items-center justify-center gap-1 rounded-lg border border-border px-4 text-sm font-semibold sm:order-none sm:w-auto"><Icon size={16} />{open ? "Close" : "Review"}</button>
      </div>
      {open && <div className="mt-3 space-y-3 border-t border-border pt-3">{children}</div>}
    </li>
  );
}
