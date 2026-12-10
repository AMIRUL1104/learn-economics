"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Bookmark, Check, ChevronLeft, ChevronRight, Download, ExternalLink } from "lucide-react";
import { fmtCount } from "@/lib/util";

const dl = (u, n) => `/api/dl?u=${encodeURIComponent(u)}&n=${encodeURIComponent(n)}`;
function useStore(key) {
  const [v, setV] = useState([]);
  useEffect(() => { try { setV(JSON.parse(localStorage.getItem(key) || "[]")); } catch {} }, [key]);
  const toggle = (id) => { const n = v.includes(id) ? v.filter((x) => x !== id) : [...v, id]; setV(n); try { localStorage.setItem(key, JSON.stringify(n)); } catch {} };
  return [v, toggle];
}
const Btn = (p) => <a {...p} className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white" />;

export default function WatchClient({ playlist, classes, cur, subject, teacher }) {
  const [tab, setTab] = useState("about");
  const [seen, toggleSeen] = useStore("le:seen"), [bm, toggleBm] = useStore("le:bm");
  useEffect(() => {
    setTab("about");
    try { const m = JSON.parse(localStorage.getItem("le:last") || "{}"); m[playlist.id] = cur.id; localStorage.setItem("le:last", JSON.stringify(m)); } catch {}
  }, [playlist.id, cur.id]);
  const i = classes.findIndex((c) => c.id === cur.id), prev = classes[i - 1], next = classes[i + 1];
  const done = classes.filter((c) => seen.includes(c.id)).length, pct = Math.round((done * 100) / classes.length);
  const tabs = [["about", "Description"], cur.notePdfUrl && ["note", "📄 Notes"], cur.infographicUrls?.length && ["info", "🖼 Infographics"], teacher && ["teacher", "Teacher"]].filter(Boolean);
  const nav = "inline-flex items-center gap-1 rounded-full border border-border bg-surface px-4 py-2 text-sm font-semibold";
  const act = "inline-flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-2 text-sm font-semibold";
  return (
    <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
      <aside className="order-2 lg:order-1 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:self-start lg:overflow-y-auto rounded-2xl border border-border bg-surface">
        <div className="border-b border-border p-4">
          <h2 className="font-bold leading-snug">{playlist.title}</h2>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-bg"><div className="h-full rounded-full" style={{ width: `${pct}%`, background: subject?.color || "rgb(var(--accent))" }} /></div>
          <p className="mt-1 text-xs text-muted">{done}/{classes.length} classes watched</p>
        </div>
        <ol>
          {classes.map((c, n) => (
            <li key={c.id}>
              <Link href={`/watch/${playlist.id}/${c.id}`} className={`flex items-start gap-3 px-4 py-3 text-sm hover:bg-bg ${c.id === cur.id ? "bg-bg font-semibold" : ""}`}>
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border border-border text-[11px]">{seen.includes(c.id) ? <Check size={13} className="text-emerald-500" /> : n + 1}</span>
                <span className="leading-snug">{c.title}</span>
              </Link>
            </li>
          ))}
        </ol>
      </aside>
      <section className="order-1 min-w-0 lg:order-2">
        <div className="aspect-video overflow-hidden rounded-2xl bg-black shadow-lg">
          <iframe key={cur.ytId} src={`https://www.youtube.com/embed/${cur.ytId}?rel=0`} title={cur.title} className="h-full w-full" allowFullScreen
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" />
        </div>
        <h1 className="mt-4 text-2xl font-bold leading-snug">{cur.title}</h1>
        <p className="mt-1 text-sm text-muted">
          {subject && <span className="font-semibold" style={{ color: subject.color }}>{subject.name}</span>}
          {cur.views > 0 && <> · 👁 {fmtCount(cur.views)}</>}
          {teacher && <> · Teacher: {teacher.name}{teacher.subscribers > 0 && ` (${fmtCount(teacher.subscribers)} subscribers)`}{teacher.channelUrl && <a href={teacher.channelUrl} target="_blank" rel="noreferrer" className="ml-1 text-accent">(Channel ↗)</a>}</>}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button onClick={() => toggleBm(cur.id)} className={act}><Bookmark size={17} className={bm.includes(cur.id) ? "fill-accent text-accent" : ""} />{bm.includes(cur.id) ? "Saved" : "Save"}</button>
          <button onClick={() => toggleSeen(cur.id)} className={act}><Check size={17} className={seen.includes(cur.id) ? "text-emerald-500" : ""} />{seen.includes(cur.id) ? "Watched" : "Mark as watched"}</button>
        </div>
        <div className="mt-6 flex gap-2 overflow-x-auto border-b border-border pb-3">
          {tabs.map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`chip whitespace-nowrap ${tab === k ? "chip-on" : ""}`}>{l}</button>)}
        </div>
        <div className="mt-5">
          {tab === "about" && <p className="whitespace-pre-line leading-relaxed">{cur.description || "No description for this class."}</p>}
          {tab === "note" && (
            <div>
              <div className="mb-3 flex flex-wrap gap-2"><Btn href={cur.notePdfUrl} target="_blank" rel="noreferrer"><ExternalLink size={16} />Open in new tab</Btn><Btn href={dl(cur.notePdfUrl, `${cur.title}-note.pdf`)}><Download size={16} />Download</Btn></div>
              <iframe src={cur.notePdfUrl} title="Notes" className="h-[70vh] w-full rounded-xl border border-border bg-white" />
            </div>
          )}
          {tab === "info" && (
            <div className="grid gap-5">
              {cur.infographicUrls.map((u, n) => (
                <figure key={u} className="rounded-2xl border border-border bg-surface p-3">
                  <a href={u} target="_blank" rel="noreferrer"><img src={u} alt={`${cur.title} infographic ${n + 1}`} className="w-full rounded-xl" /></a>
                  <figcaption className="mt-3"><Btn href={dl(u, `${cur.title}-infographic-${n + 1}.${u.split(".").pop().split("?")[0]}`)}><Download size={16} />Download</Btn></figcaption>
                </figure>
              ))}
            </div>
          )}
          {tab === "teacher" && teacher && (
            <div className="flex gap-4">
              {teacher.photoUrl && <img src={teacher.photoUrl} alt={teacher.name} className="h-20 w-20 rounded-full object-cover" />}
              <div><h3 className="text-lg font-bold">{teacher.name}</h3>{teacher.subscribers > 0 && <p className="text-sm text-muted">{fmtCount(teacher.subscribers)} subscribers</p>}<p className="mt-1 whitespace-pre-line text-muted">{teacher.bio}</p>
                {teacher.channelUrl && <a href={teacher.channelUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block font-semibold text-accent">View YouTube channel ↗</a>}</div>
            </div>
          )}
        </div>
        <div className="mt-8 flex justify-between gap-3">
          {prev ? <Link href={`/watch/${playlist.id}/${prev.id}`} className={nav}><ChevronLeft size={18} />Previous Class</Link> : <span />}
          {next ? <Link href={`/watch/${playlist.id}/${next.id}`} className={nav}>Next Class<ChevronRight size={18} /></Link> : <span />}
        </div>
      </section>
    </div>
  );
}
