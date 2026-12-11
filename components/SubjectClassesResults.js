"use client";

import { useState } from "react";
import { ClassCard, Empty, Grid } from "./Cards";
import Spinner from "./Spinner";

const emptyMessages = {
  classes: "No classes found for this subject and filter.",
  notes: "No classes with notes found for this subject and filter.",
  infographics: "No classes with infographics found for this subject and filter.",
};

export default function SubjectClassesResults({ subjectSlug, view, teacher, lang, initialItems, initialTotal }) {
  const [items, setItems] = useState(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function loadMore() {
    if (loading || items.length >= total) return;
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        view,
        skip: String(items.length),
        limit: "24",
      });
      if (teacher) params.set("teacher", teacher);
      if (lang) params.set("lang", lang);
      const response = await fetch(`/api/subject/${encodeURIComponent(subjectSlug)}/classes?${params}`);
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || "Could not load more classes");
      }
      const page = await response.json();
      const count = Number(response.headers.get("X-Total-Count")) || 0;
      setItems((current) => {
        const known = new Set(current.map((item) => item.id));
        return [...current, ...page.filter((item) => !known.has(item.id))];
      });
      setTotal(count);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {items.length ? (
        <Grid kind="classes">{items.map((item, index) => <ClassCard key={item.id} c={item} priority={index === 0} />)}</Grid>
      ) : (
        <Empty>{emptyMessages[view]}</Empty>
      )}
      {error && <p role="alert" className="mt-4 text-center text-sm text-rose-500">{error}</p>}
      {items.length > 0 && <div className="mt-6 flex flex-col items-center gap-2">
        <p className="text-sm text-muted">Showing {items.length} of {total} {view === "classes" ? "classes" : view}</p>
        {items.length < total
          ? <button type="button" onClick={loadMore} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-5 py-2 font-semibold disabled:opacity-60">
              {loading ? <><Spinner label="Loading more classes" size={16} />Loading...</> : "Load More"}
            </button>
          : <p className="text-sm font-semibold text-muted">All {view} loaded</p>}
      </div>}
    </>
  );
}
