"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

const views = [
  ["classes", "Classes"],
  ["playlists", "Playlists"],
  ["notes", "Notes"],
  ["infographics", "Infographics"],
];
const selectClass = "min-w-0 w-full rounded-lg border border-border bg-surface px-2.5 py-2 text-sm font-semibold sm:w-auto sm:min-w-36";

export default function SubjectFilterBar({ view, teacher, lang, teachers, languages }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const filtersActive = Boolean(teacher || lang);

  function navigate(update, push = false) {
    const next = new URLSearchParams(searchParams.toString());
    update(next);
    const query = next.toString();
    const href = query ? `${pathname}?${query}` : pathname;
    startTransition(() => {
      if (push) router.push(href, { scroll: false });
      else router.replace(href, { scroll: false });
    });
  }

  function setView(nextView) {
    navigate((params) => {
      if (nextView === "classes") params.delete("view");
      else params.set("view", nextView);
    }, true);
  }

  function setFilter(key, value) {
    navigate((params) => {
      if (value) params.set(key, value);
      else params.delete(key);
    });
  }

  function clearFilters() {
    navigate((params) => {
      params.delete("teacher");
      params.delete("lang");
    });
  }

  return (
    <div aria-busy={pending} className="mb-5 rounded-xl border border-border bg-surface p-2.5 sm:p-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div role="group" aria-label="Subject content type" className="flex min-w-0 gap-2 overflow-x-auto whitespace-nowrap">
          {views.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={view === key}
              onClick={() => setView(key)}
              className={`shrink-0 rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors ${view === key ? "border-accent bg-accent text-white" : "border-border bg-bg hover:border-accent"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:ml-auto sm:flex-nowrap">
          <label className="min-w-0 flex-1 sm:flex-none">
            <span className="sr-only">Teacher</span>
            <select aria-label="Teacher" value={teacher} onChange={(event) => setFilter("teacher", event.target.value)} className={selectClass}>
              <option value="">All Teachers</option>
              {teachers.map((item) => <option key={item.id} value={item.id}>{item.name || "Unnamed teacher"}</option>)}
            </select>
          </label>
          <label className="min-w-0 flex-1 sm:flex-none">
            <span className="sr-only">Language</span>
            <select aria-label="Language" value={lang} onChange={(event) => setFilter("lang", event.target.value)} className={selectClass}>
              <option value="">All Languages</option>
              {languages.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          {filtersActive && <button type="button" onClick={clearFilters} className="rounded-lg px-2.5 py-2 text-sm font-semibold text-accent hover:bg-bg">Clear filters</button>}
        </div>
      </div>
    </div>
  );
}
