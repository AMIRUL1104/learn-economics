"use client";
import { useState } from "react";
import { ClassCard, Grid, PlaylistCard, SubjectCard, withDistinctSubjectIcons } from "./Cards";
import Spinner from "./Spinner";

export default function PaginatedGrid({ items, kind, batchSize = 28 }) {
  const [limit, setLimit] = useState(batchSize);
  const [loading, setLoading] = useState(false);
  const shown = items.slice(0, limit);
  const loadMore = () => {
    if (loading) return;
    setLoading(true);
    setTimeout(() => { setLimit((value) => Math.min(value + batchSize, items.length)); setLoading(false); }, 180);
  };
  return (
    <>
      <Grid kind={kind}>
        {kind === "subjects"
          ? withDistinctSubjectIcons(shown).map((item, index) => <SubjectCard key={item.id} s={item} index={index} n={item.playlistCount || 0} priority={index === 0} />)
          : kind === "classes"
            ? shown.map((item, index) => <ClassCard key={item.id} c={item} priority={index === 0} />)
            : shown.map((item, index) => <PlaylistCard key={item.id} p={item} priority={index === 0} />)}
      </Grid>
      {items.length > 0 && <div className="mt-6 flex flex-col items-center gap-2">
        <p className="text-sm text-muted">Showing {shown.length} of {items.length} {kind}</p>
        {items.length > limit
          ? <button onClick={loadMore} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-5 py-2 font-semibold disabled:opacity-60">{loading ? <><Spinner label={`Loading more ${kind}`} size={16} />Loading...</> : "Load More"}</button>
          : <p className="text-sm font-semibold text-muted">All {kind} loaded</p>}
      </div>}
    </>
  );
}
