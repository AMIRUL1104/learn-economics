"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { SlidersHorizontal } from "lucide-react";

const chip = "min-h-11 shrink-0 rounded-xl border px-4 text-sm font-semibold";
const on = "border-accent bg-accent/30";
const off = "border-border bg-surface";

export default function SearchFilterBar({ subjects, teachers }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const get = (key) => params.get(key) || "";
  const active = ["subject", "teacher", "notes", "info"].filter(get).length;

  function set(changes) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) value ? next.set(key, value) : next.delete(key);
    startTransition(() => router.replace(`${pathname}?${next}`, { scroll: false }));
  }
  const select = (key, label, options) => (
    <select aria-label={label} value={get(key)} onChange={(e) => set({ [key]: e.target.value })} className={`${chip} ${off} min-w-0`}>
      <option value="">{label}</option>
      {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select>
  );

  return (
    <div aria-busy={pending} className="mb-4 border-b border-border pb-3">
      <div className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 gap-2 overflow-x-auto p-1 [scrollbar-width:none]">
          {[["", "All"], ["playlists", "Playlists"], ["classes", "Classes"], ["subjects", "Subjects"]].map(([key, label]) => (
            <button key={label} type="button" aria-pressed={get("type") === key} onClick={() => set({ type: key })} className={`${chip} ${get("type") === key ? on : off}`}>{label}</button>
          ))}
          {select("lang", "Language", [["বাংলা", "Bengali"], ["English", "English"]])}
        </div>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`${chip} inline-flex items-center gap-2 ${open || active ? on : off}`}>
          <span className="max-[420px]:sr-only">Filters</span>{active > 0 && ` (${active})`}<SlidersHorizontal size={16} />
        </button>
      </div>
      {open && (
        <div className="mt-3 grid gap-2 rounded-xl border border-border bg-surface p-3 sm:grid-cols-2">
          {select("subject", "All subjects", subjects)}
          {select("teacher", "All teachers", teachers)}
          {[["notes", "Notes"], ["info", "Infographics"]].map(([key, label]) => (
            <label key={key} className="flex min-h-11 items-center gap-2 text-sm font-semibold"><input type="checkbox" className="h-5 w-5" checked={get(key) === "1"} onChange={(e) => set({ [key]: e.target.checked ? "1" : "" })} />{label}</label>
          ))}
          {active > 0 && <button type="button" className={`${chip} ${off}`} onClick={() => set({ subject: "", teacher: "", notes: "", info: "" })}>Clear filters</button>}
        </div>
      )}
    </div>
  );
}
