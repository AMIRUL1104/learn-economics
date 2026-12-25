"use client";

import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { STUDENT_YEARS } from "@/lib/preferences";

const select = "w-full min-w-0 rounded-lg border border-border bg-surface px-2.5 py-2 text-sm font-semibold";

export default function ChannelFilterBar({ tab, year, chapter, chapters }) {
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function go(changes, push = false) {
    const query = new URLSearchParams(Object.entries({ tab: tab === "videos" ? "" : tab, year, chapter, ...changes }).filter(([, v]) => v)).toString();
    startTransition(() => router[push ? "push" : "replace"](query ? `${pathname}?${query}` : pathname, { scroll: false }));
  }

  return (
    <div aria-busy={pending} className="my-4 space-y-2 rounded-xl border border-border bg-surface p-2.5 sm:flex sm:items-center sm:gap-3 sm:space-y-0">
      <div role="group" aria-label="Channel content type" className="grid grid-cols-2 gap-2 sm:flex">
        {[["videos", "Videos"], ["playlists", "Playlists"]].map(([key, label]) => (
          <button key={key} type="button" aria-pressed={tab === key} onClick={() => go({ tab: key === "videos" ? "" : key }, true)}
            className={`rounded-full border px-3.5 py-2 text-sm font-semibold ${tab === key ? "border-accent bg-accent text-white" : "border-border bg-bg"}`}>{label}</button>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:ml-auto sm:w-[28rem]">
        <select aria-label="Academic year" value={year} onChange={(e) => go({ year: e.target.value, chapter: "" })} className={select}>
          <option value="">All years</option>
          {STUDENT_YEARS.filter((y) => y !== "All").map((y) => <option key={y}>{y}</option>)}
        </select>
        <select aria-label="Chapter" value={chapter} onChange={(e) => go({ chapter: e.target.value })} className={select}>
          <option value="">All chapters</option>
          {chapters.map((title) => <option key={title} value={title}>{title}</option>)}
        </select>
      </div>
    </div>
  );
}
