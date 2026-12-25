"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Play, Save, Trash2 } from "lucide-react";
import Spinner from "./Spinner";
import { formatDateTime } from "@/lib/channel-ui.mjs";
import { useSessionState } from "@/lib/session-state";
import { isProvisionalTitle } from "@/lib/review-rules.mjs";

const input = "w-full rounded-lg border border-border bg-surface px-3 py-2";
const primary = "inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 font-semibold text-white disabled:opacity-50";
const secondary = "inline-flex items-center justify-center gap-2 rounded-lg border border-border px-4 py-2 font-semibold disabled:opacity-50";
const targetPresets = [100, 200, 300, 400, 500];

function StageCard({ item, subjects, teachers, onUpdate, onRemove }) {
  const router = useRouter();
  // Keyed by the video list, so a draft is dropped when the staged item changes.
  const draftKey = `le:discovery:${item.id}:${item.classes.map((v) => v.ytId).join()}`;
  const [draft, setDraft] = useSessionState(draftKey, {
    playlist: { ...item.playlist },
    classes: item.classes.map((video) => ({ ...video })),
    teacher: item.teacher ? {
      ...item.teacher,
      updates: { ...(item.teacher.updates || {}) },
      draft: item.teacher.draft ? { ...item.teacher.draft } : null,
    } : null,
    teacherMode: item.playlist.teacherId ? "existing" : item.teacher?.draft ? "draft" : "none",
    allowSingleton: item.allowSingleton === true,
  });
  const [keptVideoIds, setKeptVideoIds] = useState(() => new Set(item.classes.map((video) => video.ytId)));
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const selectedSubject = subjects.find((subject) => subject.id === draft.playlist.subjectId);

  function setPlaylist(key, value) {
    setDraft((current) => ({ ...current, playlist: { ...current.playlist, [key]: value } }));
  }

  function setVideo(ytId, key, value) {
    setDraft((current) => ({
      ...current,
      classes: current.classes.map((video) => video.ytId === ytId ? { ...video, [key]: value } : video),
    }));
  }

  function setTeacherMode(value) {
    setDraft((current) => ({
      ...current,
      teacherMode: value,
      playlist: { ...current.playlist, teacherId: value === "existing" ? current.playlist.teacherId : "" },
    }));
  }

  function setTeacherDraft(key, value) {
    setDraft((current) => ({
      ...current,
      teacher: { ...current.teacher, draft: { ...current.teacher.draft, [key]: value } },
    }));
  }

  function setTeacherUpdate(key, value) {
    setDraft((current) => ({
      ...current,
      teacher: { ...current.teacher, updates: { ...current.teacher.updates, [key]: value } },
    }));
  }

  const untitled = !draft.playlist.targetPlaylistId && isProvisionalTitle(draft.playlist.title);

  async function generateTitle() {
    setBusy("title");
    setError("");
    try {
      const response = await fetch(`/api/admin/discovery/staging/${item.id}/titles`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subjectId: draft.playlist.subjectId, videos: draft.classes.map((v) => ({ title: v.title })) }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not generate a title.");
      setPlaylist("title", result.title);
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy("");
    }
  }

  async function save() {
    setBusy("save");
    setError("");
    try {
      const response = await fetch(`/api/admin/discovery/staging/${item.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save this review.");
      setDraft({
        playlist: { ...result.item.playlist },
        classes: result.item.classes.map((video) => ({ ...video })),
        teacher: result.item.teacher,
        teacherMode: result.item.playlist.teacherId ? "existing" : result.item.teacher?.draft ? "draft" : "none",
        allowSingleton: result.item.allowSingleton === true,
      });
      onUpdate(result.item);
      return result.item;
    } catch (reason) {
      setError(reason.message);
      return null;
    } finally {
      setBusy("");
    }
  }

  async function approve() {
    setBusy("approve");
    setError("");
    try {
      const response = await fetch(`/api/admin/discovery/staging/${item.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const saved = await response.json();
      if (!response.ok) throw new Error(saved.error || "Could not save this review.");
      const publishResponse = await fetch(`/api/admin/discovery/staging/${item.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "approve" }),
      });
      const published = await publishResponse.json();
      if (!publishResponse.ok) throw new Error(published.error || "Could not publish this playlist.");
      try { sessionStorage.removeItem(draftKey); } catch {}
      onRemove(item.id);
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy("");
    }
  }

  async function rejectVideo(ytId) {
    const video = draft.classes.find((entry) => entry.ytId === ytId);
    if (!window.confirm(`Remove "${video?.title || "this video"}" and permanently exclude it from future discovery?`)) return;
    setBusy(`reject-${ytId}`);
    setError("");
    try {
      const response = await fetch(`/api/admin/discovery/staging/${item.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reject-videos", videoIds: [ytId] }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not reject this video.");
      const updated = {
        ...item,
        classes: draft.classes.filter((video) => video.ytId !== ytId),
        status: result.remaining ? "pending" : "rejected",
      };
      setDraft((current) => ({ ...current, classes: current.classes.filter((video) => video.ytId !== ytId) }));
      setKeptVideoIds((current) => {
        const next = new Set(current);
        next.delete(ytId);
        return next;
      });
      if (result.remaining) { onUpdate(updated); router.refresh(); }
      else onRemove(item.id);
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy("");
    }
  }

  async function rejectPlaylist() {
    setBusy("reject-all");
    setError("");
    try {
      const response = await fetch(`/api/admin/discovery/staging/${item.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reject" }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not reject this playlist.");
      onRemove(item.id);
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy("");
    }
  }

  const suggestedTeacher = draft.teacher || {};

  return (
    <article className="rounded-xl border border-border bg-surface p-4">
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">{draft.playlist.title}</h2>
          <p className="text-sm text-muted">
            {selectedSubject?.name || item.subjectSnapshot?.name || "Subject"}{(selectedSubject?.academicYear || item.subjectSnapshot?.academicYear) ? ` · ${selectedSubject?.academicYear || item.subjectSnapshot?.academicYear}` : ""}
            {" · "}{draft.classes.length} {draft.classes.length === 1 ? "video" : "videos"}
          </p>
        </div>
        <span className="rounded-full bg-bg px-3 py-1 text-xs font-semibold text-muted">Pending review</span>
      </header>
      {item.publishError && <p role="status" className="mb-3 rounded-lg border border-amber-500/30 p-3 text-sm text-amber-600">Previous publish attempt: {item.publishError}. Review the item and retry.</p>}
      {(item.groupingReview || draft.classes.length === 1) && (
        <aside className="mb-4 rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 text-sm">
          <p className="font-semibold">{draft.classes.length === 1 ? "Standalone video needs confirmation" : "Related-topic grouping needs review"}</p>
          <p className="mt-1 text-muted">{item.groupingReview?.message || "A single-video playlist requires explicit confirmation before publishing."}</p>
          {item.relatedPlaylists?.length > 0 && (
            <p className="mt-2 text-muted">Existing playlist references: {item.relatedPlaylists.map((playlist) => playlist.title).join(" · ")}</p>
          )}
          {draft.classes.length === 1 && (
            <label className="mt-3 flex items-start gap-2 font-semibold">
              <input
                type="checkbox"
                checked={draft.allowSingleton}
                onChange={(event) => setDraft((current) => ({ ...current, allowSingleton: event.target.checked }))}
              />
              Allow this single video to publish as a standalone playlist
            </label>
          )}
        </aside>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        <label className="block space-y-1">
          <span className="text-sm font-semibold">Title (chapter or series)</span>
          <input value={draft.playlist.title || ""} onChange={(event) => setPlaylist("title", event.target.value)} className={input} />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-semibold">Subject (Year)</span>
          <select value={draft.playlist.subjectId || ""} onChange={(event) => setPlaylist("subjectId", event.target.value)} className={input}>
            <option value="">Select a Subject</option>
            {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}{subject.academicYear && subject.academicYear !== "All" ? ` (${subject.academicYear})` : ""}</option>)}
          </select>
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-semibold">Teacher</span>
          <select
            value={draft.teacherMode === "existing" ? draft.playlist.teacherId : draft.teacherMode === "draft" ? "__draft" : "__none"}
            onChange={(event) => {
              const value = event.target.value;
              if (value === "__draft") setTeacherMode("draft");
              else if (value === "__none") setTeacherMode("none");
              else {
                setDraft((current) => ({ ...current, teacherMode: "existing", playlist: { ...current.playlist, teacherId: value } }));
              }
            }}
            className={input}
          >
            <option value="__none">No Teacher</option>
            {suggestedTeacher.draft && <option value="__draft">Suggested draft: {suggestedTeacher.draft.name || "Name not detected"}</option>}
            {teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.name}</option>)}
          </select>
          {suggestedTeacher.channelName && !suggestedTeacher.existingTeacherId && !suggestedTeacher.draft && (
            <p className="text-xs text-muted">Source channel: {suggestedTeacher.channelName}. This is not treated as a verified Teacher name.</p>
          )}
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-semibold">Language</span>
          <select value={draft.playlist.lang || "বাংলা"} onChange={(event) => setPlaylist("lang", event.target.value)} className={input}>
            <option value="বাংলা">Bengali</option>
            <option value="English">English</option>
          </select>
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-semibold">Display order</span>
          <input type="number" value={draft.playlist.order ?? 0} onChange={(event) => setPlaylist("order", Number(event.target.value))} className={input} />
        </label>
        <label className="block space-y-1 md:col-span-2">
          <span className="text-sm font-semibold">Description</span>
          <textarea rows={3} value={draft.playlist.description || ""} onChange={(event) => setPlaylist("description", event.target.value)} className={input} />
        </label>
      </div>
      {draft.playlist.targetPlaylistId && (
        <p className="text-sm text-muted">After approval, these videos will be added to the matching existing playlist without replacing its details.</p>
      )}

      {suggestedTeacher.draft && draft.teacherMode === "draft" && (
        <aside className="mt-4 rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 text-sm">
          <p className="font-semibold">New Teacher draft · avatar placeholder</p>
          {suggestedTeacher.evidence && <p className="mt-1 text-muted">Name evidence ({suggestedTeacher.evidence.source || "channelTitle fallback"}): {suggestedTeacher.evidence.excerpt || suggestedTeacher.evidence.name}</p>}
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <label className="block space-y-1"><span className="text-xs font-semibold">Teacher name</span><input value={suggestedTeacher.draft.name || ""} onChange={(event) => setTeacherDraft("name", event.target.value)} className={input} /></label>
            <label className="block space-y-1"><span className="text-xs font-semibold">YouTube channel URL</span><input value={suggestedTeacher.draft.channelUrl || ""} onChange={(event) => setTeacherDraft("channelUrl", event.target.value)} className={input} /></label>
            <label className="block space-y-1 md:col-span-2"><span className="text-xs font-semibold">Channel description / Bio</span><textarea rows={3} value={suggestedTeacher.draft.bio || ""} onChange={(event) => setTeacherDraft("bio", event.target.value)} className={input} /></label>
          </div>
          <p className="mt-1 text-muted">Missing: {(suggestedTeacher.missingFields || []).join(", ") || "none"}</p>
        </aside>
      )}
      {suggestedTeacher.existingTeacherId && draft.teacherMode === "existing" && draft.playlist.teacherId === suggestedTeacher.existingTeacherId && (Object.keys(suggestedTeacher.updates || {}).length > 0 || suggestedTeacher.evidence) && (
        <aside className="mt-4 rounded-lg border border-border p-3 text-sm">
          <p className="font-semibold">Teacher match / profile enrichment</p>
          {suggestedTeacher.evidence && <p className="mt-1 text-muted">Name evidence ({suggestedTeacher.evidence.source || "channelTitle fallback"}): {suggestedTeacher.evidence.excerpt || suggestedTeacher.evidence.name}</p>}
          <p className="mt-1 text-muted">Approval fills missing fields only; existing admin values are preserved.</p>
          {Object.prototype.hasOwnProperty.call(suggestedTeacher.updates, "channelUrl") && <label className="mt-3 block space-y-1"><span className="text-xs font-semibold">YouTube channel URL</span><input value={suggestedTeacher.updates.channelUrl || ""} onChange={(event) => setTeacherUpdate("channelUrl", event.target.value)} className={input} /></label>}
          {Object.prototype.hasOwnProperty.call(suggestedTeacher.updates, "bio") && <label className="mt-3 block space-y-1"><span className="text-xs font-semibold">Bio</span><textarea rows={3} value={suggestedTeacher.updates.bio || ""} onChange={(event) => setTeacherUpdate("bio", event.target.value)} className={input} /></label>}
        </aside>
      )}

      <section className="mt-5">
        <h3 className="mb-2 font-semibold">Included videos</h3>
        <div className="space-y-2">
          {draft.classes.slice().sort((a, b) => a.order - b.order).map((video) => (
            <div key={video.ytId} className="rounded-lg border border-border p-3">
              <div className="flex flex-col gap-3 sm:flex-row">
                <img
                  src={video.metadata?.thumbnails?.medium?.url || video.metadata?.thumbnails?.high?.url || video.metadata?.thumbnails?.default?.url || `https://i.ytimg.com/vi/${video.ytId}/default.jpg`}
                  alt=""
                  loading="lazy"
                  className="aspect-video w-full rounded-md bg-bg object-cover sm:w-40"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <a className="text-xs font-medium text-accent underline" href={`https://www.youtube.com/watch?v=${video.ytId}`} target="_blank" rel="noopener noreferrer">Open video</a>
                  <input aria-label={`Video title for ${video.ytId}`} value={video.title || ""} onChange={(event) => setVideo(video.ytId, "title", event.target.value)} className={input} />
                  <textarea aria-label={`Video description for ${video.ytId}`} rows={2} value={video.description || ""} onChange={(event) => setVideo(video.ytId, "description", event.target.value)} placeholder="Topic-relevant description (optional)" className={input} />
                  {video.suggestedChapterTitle && <p className="text-xs text-muted">Suggested chapter: {video.suggestedChapterTitle}</p>}
                  {video.metadata?.isNonLecture && <p className="rounded-md bg-amber-500/10 px-2 py-1 text-xs text-amber-700">Non-lecture / noise: {video.metadata.nonLectureReason || "Review this item before publishing."}</p>}
                  <label className="flex items-center gap-2 text-xs">
                    <span className="font-semibold">Display order</span>
                    <input aria-label={`Display order for ${video.title}`} type="number" value={video.order} onChange={(event) => setVideo(video.ytId, "order", Number(event.target.value))} className={`${input} w-24`} />
                  </label>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-pressed={keptVideoIds.has(video.ytId)}
                  disabled={!!busy}
                  onClick={() => setKeptVideoIds((current) => new Set(current).add(video.ytId))}
                  className={`${secondary} px-3 py-2 text-sm ${keptVideoIds.has(video.ytId) ? "text-emerald-600" : ""}`}
                >
                  <Check size={16} />{keptVideoIds.has(video.ytId) ? "Kept" : "Keep"}
                </button>
                <button type="button" disabled={!!busy} onClick={() => rejectVideo(video.ytId)} className={`${secondary} px-3 py-2 text-sm text-rose-500`}>
                  {busy === `reject-${video.ytId}` ? <Spinner label="Removing video" size={16} /> : <Trash2 size={16} />}Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {error && <p role="alert" className="mt-4 rounded-lg border border-rose-500/30 p-3 text-sm text-rose-500">{error}</p>}
      {draft.classes.length === 1 && !draft.allowSingleton && <p className="mt-4 text-sm text-amber-500">Blocks publishing: "{draft.playlist.title}" has one video. Tick the standalone confirmation above.</p>}
      {untitled && (
        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-amber-500">
          <p>Blocks publishing: "{draft.playlist.title || "Untitled"}" ({draft.classes.length} videos) has no real chapter title.</p>
          <button type="button" disabled={!!busy} onClick={generateTitle} className={secondary}>{busy === "title" ? <Spinner label="Generating title" size={16} /> : null}AI Chapter Title</button>
        </div>
      )}
      <footer className="mt-5 flex flex-wrap gap-2">
        <button type="button" disabled={!!busy} onClick={save} className={secondary}>
          {busy === "save" ? <Spinner label="Saving review" size={16} /> : <Save size={16} />}Save edits
        </button>
        <button type="button" disabled={!!busy || untitled || !draft.classes.length || (draft.classes.length === 1 && !draft.allowSingleton)} onClick={approve} className={primary}>
          {busy === "approve" ? <Spinner label="Publishing playlist" size={16} /> : <Check size={16} />}Approve &amp; Publish
        </button>
        <button type="button" disabled={!!busy} onClick={rejectPlaylist} className={`${secondary} text-rose-500`}>
          {busy === "reject-all" ? <Spinner label="Rejecting playlist" size={16} /> : null}Reject playlist
        </button>
      </footer>
    </article>
  );
}

export default function AdminDiscovery({ initialSettings, initialQueue, initialRuns, subjects, teachers, providers }) {
  const router = useRouter();
  const [settings, setSettings] = useState({
    ...initialSettings,
    seedQueries: initialSettings.seedQueries.join("\n"),
    seedChannels: initialSettings.seedChannels.join("\n"),
    seedPlaylists: initialSettings.seedPlaylists.join("\n"),
  });
  const [customTarget, setCustomTarget] = useState(!targetPresets.includes(Number(initialSettings.dailyTarget)));
  const [queue, setQueue] = useState(initialQueue.rows);
  const [total, setTotal] = useState(initialQueue.total);
  const [runs, setRuns] = useState(initialRuns);
  const [savingSettings, setSavingSettings] = useState(false);
  const [running, setRunning] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function persistSettings() {
    const response = await fetch("/api/admin/discovery/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not save discovery settings.");
    setSettings({
      ...result.settings,
      seedQueries: result.settings.seedQueries.join("\n"),
      seedChannels: result.settings.seedChannels.join("\n"),
      seedPlaylists: result.settings.seedPlaylists.join("\n"),
    });
    setCustomTarget(!targetPresets.includes(Number(result.settings.dailyTarget)));
    return result.settings;
  }

  async function saveSettings(event) {
    event.preventDefault();
    setSavingSettings(true);
    setMessage("");
    setError("");
    try {
      await persistSettings();
      setMessage("Discovery settings saved.");
    } catch (reason) {
      setError(reason.message);
    } finally {
      setSavingSettings(false);
    }
  }

  async function startRun(runId = "") {
    setRunning(true);
    setError("");
    setMessage(runId ? "Resuming discovery run..." : "Running YouTube discovery...");
    try {
      if (!runId) await persistSettings();
      const response = await fetch(runId ? `/api/admin/discovery/runs/${runId}` : "/api/admin/discovery/runs", {
        method: "POST",
      });
      const result = await response.json();
      if (response.status === 401) { window.location.href = "/admin/login"; return; }
      if (!response.ok) throw new Error(result.error || "Discovery run failed.");
      setRuns((current) => [result.run, ...current.filter((run) => run.id !== result.run.id)].slice(0, 5));
      setMessage("Discovery completed. Review the staged playlists below.");
      await reloadQueue();
      router.refresh();
    } catch (reason) {
      setError(reason.message);
      try {
        const response = await fetch("/api/admin/discovery/runs");
        const result = await response.json();
        if (response.ok) setRuns(result.runs);
      } catch (refreshError) {
        setError(`${reason.message} Run status could not be refreshed: ${refreshError.message}`);
      }
    } finally {
      setRunning(false);
    }
  }

  async function reloadQueue() {
    const response = await fetch("/api/admin/discovery/staging?status=pending&limit=20");
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not refresh the review queue.");
    setQueue(result.rows);
    setTotal(result.total);
  }

  async function loadMore() {
    setLoadingMore(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/discovery/staging?status=pending&skip=${queue.length}&limit=20`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load more staged playlists.");
      setQueue((current) => [...current, ...result.rows]);
      setTotal(result.total);
    } catch (reason) {
      setError(reason.message);
    } finally {
      setLoadingMore(false);
    }
  }

  function removeItem(id) {
    setQueue((current) => current.filter((item) => item.id !== id));
    setTotal((current) => Math.max(0, current - 1));
    router.refresh();
  }

  function updateItem(item) {
    setQueue((current) => current.map((entry) => entry.id === item.id ? item : entry));
  }

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">AI Discovery</h1>
        <p className="mt-1 text-sm text-muted">Discover economics lectures, map them to existing Subjects, then review before publishing.</p>
      </header>

      {message && <p role="status" className="rounded-lg border border-border bg-surface px-4 py-3 text-sm">{message}</p>}
      {error && <p role="alert" className="rounded-lg border border-rose-500/30 bg-surface px-4 py-3 text-sm text-rose-500">{error}</p>}

      <section className="rounded-xl border border-border bg-surface p-4">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Daily discovery settings</h2>
            <p className="mt-1 text-sm text-muted">Scheduled daily at 09:00 Asia/Dhaka (03:00 UTC). Videos shorter than 5 minutes are excluded.</p>
          </div>
          <button type="button" disabled={running} onClick={() => startRun()} className={primary}>
            {running ? <Spinner label="Running discovery" size={16} /> : <Play size={16} />}Run discovery now
          </button>
        </div>
        <form onSubmit={saveSettings} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="flex items-center gap-3 rounded-lg border border-border p-3 text-sm font-semibold">
              <input type="checkbox" checked={settings.enabled} onChange={(event) => setSettings((current) => ({ ...current, enabled: event.target.checked }))} />
              Enable scheduled discovery
            </label>
            <label className="block space-y-1">
              <span className="text-sm font-semibold">Daily new-video target</span>
              <select
                value={customTarget ? "custom" : String(settings.dailyTarget)}
                onChange={(event) => {
                  if (event.target.value === "custom") setCustomTarget(true);
                  else {
                    setCustomTarget(false);
                    setSettings((current) => ({ ...current, dailyTarget: Number(event.target.value) }));
                  }
                }}
                className={input}
              >
                {targetPresets.map((target) => <option key={target} value={target}>{target} videos per day</option>)}
                <option value="custom">Custom target</option>
              </select>
              {customTarget && (
                <input
                  aria-label="Custom daily new-video target"
                  type="number"
                  min="1"
                  step="1"
                  value={settings.dailyTarget}
                  onChange={(event) => setSettings((current) => ({ ...current, dailyTarget: Number(event.target.value) }))}
                  className={input}
                />
              )}
              <p className="text-xs text-muted">Approximate target; discovery may process up to 25 additional videos to complete a batch.</p>
            </label>
            <label className="block space-y-1">
              <span className="text-sm font-semibold">Daily discovery API quota budget</span>
              <select value={settings.dailyQuotaBudget} onChange={(event) => setSettings((current) => ({ ...current, dailyQuotaBudget: Number(event.target.value) }))} className={input}>
                {[1000, 2500, 5000, 8000].map((units) => <option key={units} value={units}>{units.toLocaleString("en")} units per day</option>)}
              </select>
            </label>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <label className="block space-y-1">
              <span className="text-sm font-semibold">Seed Economics search queries</span>
              <textarea rows={5} value={settings.seedQueries} onChange={(event) => setSettings((current) => ({ ...current, seedQueries: event.target.value }))} placeholder={"Economics lecture Bangladesh\nHonours economics chapter"} className={input} />
            </label>
            <label className="block space-y-1">
              <span className="text-sm font-semibold">Seed YouTube channel IDs</span>
              <textarea rows={5} value={settings.seedChannels} onChange={(event) => setSettings((current) => ({ ...current, seedChannels: event.target.value }))} placeholder="UC... (one ID or channel URL per line)" className={input} />
            </label>
            <label className="block space-y-1">
              <span className="text-sm font-semibold">Seed playlist URLs or IDs</span>
              <textarea rows={5} value={settings.seedPlaylists} onChange={(event) => setSettings((current) => ({ ...current, seedPlaylists: event.target.value }))} placeholder="https://www.youtube.com/playlist?list=..." className={input} />
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted">AI readiness: Gemini {providers.gemini ? "configured" : "not configured"} · OpenRouter {providers.openRouter ? "configured" : "not configured"}. Configure provider keys in server environment settings.</p>
            <button type="submit" disabled={savingSettings} className={secondary}>
              {savingSettings ? <Spinner label="Saving settings" size={16} /> : <Save size={16} />}Save settings
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-xl border border-border bg-surface p-4">
        <h2 className="text-lg font-bold">Recent discovery runs</h2>
        {!runs.length ? <p className="mt-3 text-sm text-muted">No discovery runs yet.</p> : (
          <div className="mt-3 space-y-2">
            {runs.map((run) => (
              <div key={run.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3 text-sm">
                <div>
                  <p className="font-semibold">{run.trigger === "cron" ? "Scheduled" : "Manual"} · {run.status}</p>
                  <p className="text-xs text-muted">{formatDateTime(run.createdAt) || "Recently"} · Fetched {run.counters?.fetched || 0} · Already in DB {run.counters?.alreadyInDb || 0} · New unique {run.counters?.newUnique || 0}{run.counters?.quotaEstimate ? ` · YouTube quota ${run.counters.quotaEstimate}` : ""}</p>
                  {run.error && <p className="mt-1 text-xs text-rose-500">{run.error}</p>}
                </div>
                {["failed", "running", "queued"].includes(run.status) && <button type="button" disabled={running} onClick={() => startRun(run.id)} className={secondary}>{running ? <Spinner label="Resuming run" size={16} /> : null}Resume</button>}
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold">Review queue</h2>
            <p className="text-sm text-muted">{total.toLocaleString("en")} pending playlists · newest first</p>
          </div>
        </div>
        {!queue.length ? (
          <div className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">No playlists are waiting for review.</div>
        ) : (
          <div className="space-y-4">
            {queue.map((item) => <StageCard key={item.id} item={item} subjects={subjects} teachers={teachers} onUpdate={updateItem} onRemove={removeItem} />)}
          </div>
        )}
        {queue.length < total && <div className="mt-4 text-center"><button type="button" disabled={loadingMore} onClick={loadMore} className={secondary}>{loadingMore ? <Spinner label="Loading queue" size={16} /> : null}Load more</button></div>}
      </section>
    </section>
  );
}
