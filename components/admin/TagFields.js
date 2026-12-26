"use client";

import { YEARS } from "@/lib/years.mjs";

const select = "w-full min-w-0 rounded-lg border border-border bg-bg px-3 py-2 text-sm";

// Primary subject, optional extra subjects and years. `value` is { subjectId, relatedSubjectIds, years }.
export default function TagFields({ subjects, value, onChange, label = "Subject" }) {
  const primary = value.subjectId || "";
  const related = value.relatedSubjectIds || [];
  const years = value.years || [];
  const emit = (changes) => onChange({ subjectId: primary, relatedSubjectIds: related, years, ...changes });
  const option = (s) => <option key={s.id} value={s.id}>{s.name} ({s.academicYear || "All"})</option>;

  return (
    <div className="space-y-2">
      <select aria-label={label} value={primary} className={select}
        onChange={(e) => emit({ subjectId: e.target.value, relatedSubjectIds: related.filter((id) => id !== e.target.value) })}>
        <option value="">Choose subject</option>
        {subjects.map(option)}
      </select>
      {primary && (
        <div className="flex flex-wrap items-center gap-2">
          {related.map((id) => (
            <button key={id} type="button" className="rounded-full border border-border px-3 py-1 text-xs" onClick={() => emit({ relatedSubjectIds: related.filter((x) => x !== id) })}>
              + {subjects.find((s) => s.id === id)?.name || "Unknown"} ✕<span className="sr-only"> Remove</span>
            </button>
          ))}
          <select aria-label={`Add another subject to ${label}`} value="" className="min-w-0 max-w-full rounded-lg border border-border bg-bg px-2 py-1 text-xs"
            onChange={(e) => e.target.value && emit({ relatedSubjectIds: [...related, e.target.value] })}>
            <option value="">+ Another subject</option>
            {subjects.filter((s) => s.id !== primary && !related.includes(s.id)).map(option)}
          </select>
        </div>
      )}
      <div role="group" aria-label={`Academic years for ${label}`} className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {YEARS.map((year) => (
          <label key={year} className="flex items-center gap-1.5">
            <input type="checkbox" checked={years.includes(year)} onChange={() => emit({ years: years.includes(year) ? years.filter((y) => y !== year) : YEARS.filter((y) => y === year || years.includes(y)) })} />
            {year}
          </label>
        ))}
      </div>
      {!years.length && <p className="text-xs text-muted">No year ticked: follows the subject’s year.</p>}
    </div>
  );
}
