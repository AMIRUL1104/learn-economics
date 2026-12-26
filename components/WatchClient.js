"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Bookmark, Check, ChevronLeft, ChevronRight, Download, ExternalLink, Play } from "lucide-react";
import { fmtCount, thumb } from "@/lib/util";
import Spinner from "@/components/Spinner";

const dl = (u, n) => `/api/dl?u=${encodeURIComponent(u)}&n=${encodeURIComponent(n)}`;
function useStore(key) {
  const [v, setV] = useState([]);
  useEffect(() => { try { setV(JSON.parse(localStorage.getItem(key) || "[]")); } catch {} }, [key]);
  const toggle = (id) => { const n = v.includes(id) ? v.filter((x) => x !== id) : [...v, id]; setV(n); try { localStorage.setItem(key, JSON.stringify(n)); } catch {} };
  return [v, toggle];
}
const Btn = (p) => <a {...p} className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white" />;

export default function WatchClient({ playlist, classes, cur, subject, teacher, channel, notes = [], years = [], extraSubjects = [] }) {
  const [tab, setTab] = useState("about");
  const [playing, setPlaying] = useState(false);
  const [noteFile, setNoteFile] = useState(null);
  const [noteMessage, setNoteMessage] = useState("");
  const [noteError, setNoteError] = useState("");
  const [submittingNote, setSubmittingNote] = useState(false);
  const [seen, toggleSeen] = useStore("le:seen"), [bm, toggleBm] = useStore("le:bm");
  useEffect(() => {
    setTab("about");
    setPlaying(false);
    setNoteFile(null);
    setNoteMessage("");
    setNoteError("");
    try { const m = JSON.parse(localStorage.getItem("le:last") || "{}"); m[playlist.id] = cur.id; localStorage.setItem("le:last", JSON.stringify(m)); } catch {}
  }, [playlist.id, cur.id]);
  async function submitNote(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    if (!noteFile) {
      setNoteError("Choose a PDF file to submit.");
      return;
    }
    const form = new FormData();
    form.append("classId", cur.id);
    form.append("file", noteFile);
    form.append("website", "");
    setSubmittingNote(true);
    setNoteError("");
    setNoteMessage("");
    try {
      const response = await fetch("/api/notes/submissions", { method: "POST", body: form });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Your note could not be submitted.");
      setNoteFile(null);
      setNoteMessage("Submitted for review. It will appear here after admin approval.");
      formElement.reset();
    } catch (error) {
      setNoteError(error.message);
    } finally {
      setSubmittingNote(false);
    }
  }
  const i = classes.findIndex((c) => c.id === cur.id), prev = classes[i - 1], next = classes[i + 1];
  const done = classes.filter((c) => seen.includes(c.id)).length, pct = Math.round((done * 100) / classes.length);
  const tabs = [["about", "Description"], ["note", "📄 Notes"], cur.infographicUrls?.length && ["info", "🖼 Infographics"], teacher && ["teacher", "Teacher"]].filter(Boolean);
  const noteItems = [
    ...(cur.notePdfUrl ? [{
      id: `legacy-${cur.id}`,
      fileName: `${cur.title}-note.pdf`,
      href: `/api/notes/classes/${cur.id}/file`,
    }] : []),
    ...notes.map((note) => ({ ...note, href: `/api/notes/${note.id}/file` })),
  ];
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
          {playing ? (
            <iframe
              key={cur.ytId}
              src={`https://www.youtube-nocookie.com/embed/${cur.ytId}?rel=0&autoplay=1`}
              title={cur.title}
              className="h-full w-full"
              allowFullScreen
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            />
          ) : (
            <button
              type="button"
              onClick={() => setPlaying(true)}
              aria-label={`Play ${cur.title}`}
              className="group relative block h-full w-full"
            >
              <img src={thumb(cur.ytId)} alt="" fetchPriority="high" className="h-full w-full object-cover" />
              <span className="absolute inset-0 grid place-items-center bg-black/25 transition group-hover:bg-black/40">
                <span className="grid h-16 w-16 place-items-center rounded-full bg-red-600 text-white shadow-xl transition group-hover:scale-110">
                  <Play size={30} fill="currentColor" />
                </span>
              </span>
            </button>
          )}
        </div>
        <h1 className="mt-4 text-2xl font-bold leading-snug">{cur.title}</h1>
        <p className="mt-1 text-sm text-muted">
          {subject && <span className="font-semibold" style={{ color: subject.color }}>{subject.name}</span>}
          {cur.views > 0 && <> · 👁 {fmtCount(cur.views)}</>}
          {channel && <> · Channel: <a href={`/channels/${channel.id}`} className="font-semibold text-accent">{channel.name}</a></>}
          {teacher && <> · Teacher: {teacher.name}{teacher.subscribers > 0 && ` (${fmtCount(teacher.subscribers)} subscribers)`}{teacher.channelUrl && <a href={teacher.channelUrl} target="_blank" rel="noreferrer" className="ml-1 text-accent">(Channel ↗)</a>}</>}
        </p>
        <div className="mt-2 flex flex-wrap gap-2 text-xs">
          {years.filter((y) => y !== "All").map((y) => <span key={y} className="chip">{y}</span>)}
          {extraSubjects.map((name) => <span key={name} className="chip">+ {name}</span>)}
        </div>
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
            <div className="space-y-6">
              <section>
                <h2 className="mb-3 text-lg font-bold">Approved Notes</h2>
                {noteItems.length ? (
                  <div className="space-y-3">
                    {noteItems.map((note) => (
                      <details key={note.id} className="rounded-xl border border-border bg-surface p-4">
                        <summary className="cursor-pointer font-semibold">{note.fileName || "Class note PDF"}</summary>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Btn href={note.href} target="_blank" rel="noreferrer"><ExternalLink size={16} />Open in new tab</Btn>
                          <Btn href={`${note.href}?download=1`}><Download size={16} />Download</Btn>
                        </div>
                        <iframe loading="lazy" src={note.href} title={note.fileName || "Class note"} className="mt-3 h-[70vh] w-full rounded-xl border border-border bg-white" />
                      </details>
                    ))}
                  </div>
                ) : <p className="rounded-xl border border-border bg-surface p-4 text-sm text-muted">No approved PDFs yet.</p>}
              </section>
              <section className="rounded-xl border border-border bg-surface p-4">
                <h2 className="text-lg font-bold">Submit a PDF Note</h2>
                <p className="mt-1 text-sm text-muted">Your note will be reviewed by an admin before it becomes visible.</p>
                <form onSubmit={submitNote} className="mt-4 space-y-3">
                  <label className="block text-sm font-semibold">
                    PDF file (maximum 4 MB)
                    <input type="file" accept="application/pdf,.pdf" required onChange={(event) => setNoteFile(event.target.files?.[0] || null)} className="mt-2 block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-bg file:px-3 file:py-2 file:font-semibold" />
                  </label>
                  <label aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
                    Website
                    <input name="website" tabIndex={-1} autoComplete="off" />
                  </label>
                  <button type="submit" disabled={submittingNote} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
                    {submittingNote ? <><Spinner label="Submitting note" size={18} />Submitting</> : "Submit for Review"}
                  </button>
                  {noteMessage && <p role="status" className="text-sm text-emerald-700">{noteMessage}</p>}
                  {noteError && <p role="alert" className="text-sm text-red-700">{noteError}</p>}
                </form>
              </section>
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
