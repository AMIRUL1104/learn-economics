"use client";
import { useEffect, useState } from "react";
import { ClassCard, Empty, Grid } from "./Cards";
import { PageSkeleton } from "./Skeleton";

export default function SavedClient() {
  const [d, setD] = useState(null);
  useEffect(() => {
    (async () => {
      let bm = [], last = {};
      try { bm = JSON.parse(localStorage.getItem("le:bm") || "[]"); last = JSON.parse(localStorage.getItem("le:last") || "{}"); } catch {}
      const cont = Object.values(last), ids = [...new Set([...bm, ...cont])];
      const rows = ids.length ? await (await fetch(`/api/classes?ids=${ids.join(",")}`)).json() : [];
      setD({ saved: rows.filter((r) => bm.includes(r.id)), cont: rows.filter((r) => cont.includes(r.id)) });
    })();
  }, []);
  if (!d) return <PageSkeleton />;
  return (
    <div className="space-y-10">
      <section><h1 className="mb-4 text-xl font-bold">▶ Continue Watching</h1>{d.cont.length ? <Grid kind="classes">{d.cont.map((c) => <ClassCard key={c.id} c={c} />)}</Grid> : <Empty>You have not started watching any classes yet.</Empty>}</section>
      <section><h2 className="mb-4 text-xl font-bold">🔖 Saved Classes</h2>{d.saved.length ? <Grid kind="classes">{d.saved.map((c) => <ClassCard key={c.id} c={c} />)}</Grid> : <Empty>You have no saved classes.</Empty>}</section>
      <p className="text-center text-sm text-muted">Saved classes and progress are stored only in this browser.</p>
    </div>
  );
}
