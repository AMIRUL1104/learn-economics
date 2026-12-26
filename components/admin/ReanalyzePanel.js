"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import TagFields from "./TagFields";
import Spinner from "./Spinner";

const button = "rounded-lg border border-border px-4 py-2 text-sm font-semibold disabled:opacity-50";
const input = "w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm";

export default function ReanalyzePanel({ playlist, subjects, videoCount }) {
  const router = useRouter();
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");

  async function call(method, body) {
    const response = await fetch(`/api/admin/playlists/${playlist.id}/reanalyze`, { method, headers: { "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Request failed");
    return data;
  }

  async function analyze() {
    if (draft && !window.confirm("Re-run AI? Your edits below will be replaced.")) return;
    setBusy("analyze");
    setMessage("");
    try { setDraft(await call("POST")); } catch (error) { setMessage(error.message); }
    setBusy("");
  }

  async function apply() {
    if (!window.confirm("Apply to the live site? Videos may move into new chapter playlists. Nothing is deleted.")) return;
    setBusy("apply");
    setMessage("");
    try {
      const assignments = Object.fromEntries(draft.videos.map((v) => [v.ytId, v.chapter]));
      const { playlists } = await call("PUT", { chapters: draft.chapters, assignments });
      setDraft(null);
      setMessage(`Applied. ${playlists} chapter playlist(s) updated.`);
      router.refresh();
    } catch (error) { setMessage(error.message); }
    setBusy("");
  }

  const setChapter = (key, changes) => setDraft((d) => ({ ...d, chapters: d.chapters.map((c) => (c.key === key ? { ...c, ...changes } : c)) }));
  const move = (ytId, chapter) => setDraft((d) => ({ ...d, videos: d.videos.map((v) => (v.ytId === ytId ? { ...v, chapter } : v)) }));
  const addChapter = () => setDraft((d) => ({ ...d, chapters: [...d.chapters, { key: `c${Date.now()}`, title: "", subjectId: playlist.subjectId, relatedSubjectIds: [], years: [] }] }));
  const videosIn = (key) => draft.videos.filter((v) => (key ? v.chapter === key : !draft.chapters.some((c) => c.key === v.chapter)));

  const rows = (videos) => (
    <ul className="mt-2 space-y-2">
      {videos.map((video) => (
        <li key={video.ytId} className="text-sm">
          <p className="break-words">{video.title}</p>
          <select aria-label={`Chapter for ${video.title}`} value={video.chapter} onChange={(e) => move(video.ytId, e.target.value)} className={`${input} mt-1 sm:w-72`}>
            <option value="">Stays in this playlist</option>
            {draft.chapters.map((c, i) => <option key={c.key} value={c.key}>Chapter {i + 1}: {c.title || "(no title)"}</option>)}
          </select>
        </li>
      ))}
    </ul>
  );

  return (
    <section className="max-w-3xl space-y-4">
      <Link href="/admin/playlists" className="text-sm text-muted">← All Playlists</Link>
      <h1 className="break-words text-2xl font-bold">Re-analyze: {playlist.title}</h1>
      <p className="text-sm text-muted">{videoCount} videos. The AI reads titles only. Nothing changes until you press Apply.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} disabled={!!busy || !videoCount} onClick={analyze}>{busy === "analyze" && <Spinner label="Analyzing" size={16} />}{draft ? "Re-run Analyze" : "Analyze"}</button>
        {draft && <button type="button" className={button} disabled={!!busy} onClick={addChapter}>Add chapter</button>}
        {draft && <button type="button" className={`${button} bg-accent text-white`} disabled={!!busy} onClick={apply}>{busy === "apply" && <Spinner label="Applying" size={16} />}Apply changes</button>}
        <a href={`/playlist/${playlist.id}`} target="_blank" rel="noreferrer" className={button}>View public</a>
      </div>
      {message && <p role="status" className="break-words text-sm">{message}</p>}
      {draft?.chapters.map((chapter, i) => (
        <section key={chapter.key} className="space-y-2 rounded-xl border border-border bg-surface p-3">
          <h2 className="font-bold">Chapter {i + 1} · {videosIn(chapter.key).length} videos</h2>
          <input aria-label={`Chapter ${i + 1} title`} value={chapter.title} onChange={(e) => setChapter(chapter.key, { title: e.target.value })} className={input} />
          <TagFields label={`Chapter ${i + 1}`} subjects={subjects} value={chapter} onChange={(tags) => setChapter(chapter.key, tags)} />
          {rows(videosIn(chapter.key))}
        </section>
      ))}
      {draft && videosIn("").length > 0 && (
        <section className="rounded-xl border border-dashed border-amber-500 p-3">
          <h2 className="font-bold">Unassigned · {videosIn("").length} videos (stay in this playlist)</h2>
          {rows(videosIn(""))}
        </section>
      )}
    </section>
  );
}
