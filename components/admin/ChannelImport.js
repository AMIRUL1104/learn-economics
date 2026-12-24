"use client";

import { useEffect, useRef, useState } from "react";

const input = "w-full min-w-0 rounded-lg border border-border bg-surface px-3 py-2 text-sm";
const button = "rounded-lg border border-border px-4 py-2 text-sm font-semibold disabled:opacity-50";
const STATUSES = ["pending_fetch", "staged", "queued", "grouping", "review", "publishing", "published", "waiting", "failed", "dismissed"];
const label = (status) => status === "pending_fetch" ? "fetching" : status;

async function api(url, method = "GET", body) {
  const response = await fetch(url, { method, ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) });
  if (response.status === 401) window.location.href = "/admin/login";
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}

export default function ChannelImport({ channel, subjects, onBack }) {
  const [jobId, setJobId] = useState("");
  const [items, setItems] = useState([]);
  const [detail, setDetail] = useState(null);
  const [selected, setSelected] = useState([]);
  const [filter, setFilter] = useState("");
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState("Scanning channel...");
  const alive = useRef(true);
  const looping = useRef(false);

  const load = async (id) => setItems((await api(`/api/admin/channel-imports/${id}`)).items);
  const open = async (id) => setDetail(await api(`/api/admin/channel-imports/${jobId}?item=${id}`));

  // The browser drives the queue, so leaving the page pauses it safely.
  async function run(id = jobId) {
    if (looping.current) return;
    looping.current = true;
    setRunning(true);
    try {
      while (alive.current && looping.current) {
        const result = await api(`/api/admin/channel-imports/${id}/step`, "POST");
        await load(id);
        if (result.idle) { setMessage("Nothing left to process."); break; }
        if (result.busy) { setMessage("Another tab is processing this queue."); break; }
        if (result.paused) { setMessage(`Paused until ${new Date(result.retryAt).toLocaleString()}. Resume after that.`); break; }
        setMessage("Processing...");
      }
    } catch (error) {
      setMessage(error.message);
    } finally {
      looping.current = false;
      setRunning(false);
    }
  }

  useEffect(() => {
    alive.current = true;
    api(`/api/admin/channels/${channel.channelId}/scan`, "POST")
      .then(async ({ id, counts }) => {
        setJobId(id);
        await load(id);
        setMessage(`Found ${counts.found}: ${counts.added} new, ${counts.alreadyLive} already live, ${counts.alreadyStaged} already staged.`);
        await run(id);
      })
      .catch((error) => setMessage(error.message));
    return () => { alive.current = false; };
  }, [channel.channelId]);

  async function act(task) {
    try { await task(); await load(jobId); } catch (error) { setMessage(error.message); }
  }
  const patch = (body) => act(async () => { await api(`/api/admin/channel-items/${detail.id}`, "PATCH", body); await open(detail.id); });

  async function analyze() {
    await act(async () => { await api("/api/admin/channel-items/analyze", "POST", { ids: selected }); setDetail(null); });
    run();
  }

  async function publish() {
    if (!window.confirm(`Publish ${selected.length} selected playlist(s) to the live site?`)) return;
    setRunning(true);
    setDetail(null);
    const errors = [];
    let done = 0;
    for (const id of selected) {
      try {
        const [result] = (await api("/api/admin/channel-items/publish", "POST", { ids: [id] })).results;
        if (result.error) errors.push(`${items.find((item) => item.id === id)?.title}: ${result.error}`);
        else done++;
      } catch (error) { errors.push(error.message); }
    }
    setRunning(false);
    setSelected([]);
    await load(jobId);
    setMessage(`Published ${done}.${errors.length ? ` Not published: ${errors.join(" | ")}` : ""}`);
  }

  const visible = items.filter((item) => !filter || item.status === filter);
  const subjectName = (id) => subjects.find((subject) => subject.id === id)?.name;

  return (
    <div>
      <button type="button" onClick={onBack} className={button}>← Channels</button>
      <h1 className="mt-3 break-words text-xl font-bold">Import: {channel.title}</h1>
      <p role="status" className="mt-1 break-words text-sm text-muted">{message}</p>
      <div className="my-3 flex flex-wrap gap-2">
        <select aria-label="Filter by status" value={filter} onChange={(event) => { setFilter(event.target.value); setSelected([]); }} className={`${input} sm:w-48`}>
          <option value="">All statuses ({items.length})</option>
          {STATUSES.map((status) => <option key={status} value={status}>{label(status)} ({items.filter((item) => item.status === status).length})</option>)}
        </select>
        <button type="button" className={button} onClick={() => setSelected(selected.length === visible.length ? [] : visible.map((item) => item.id))}>Select all shown</button>
        <button type="button" className={button} disabled={!selected.length || running} onClick={analyze}>Analyze Selected ({selected.length})</button>
        <button type="button" className={`${button} bg-accent text-white`} disabled={!selected.length || running} onClick={publish}>Approve &amp; Publish</button>
        {running ? <button type="button" className={button} onClick={() => { looping.current = false; }}>Pause</button>
          : <button type="button" className={button} disabled={!jobId} onClick={() => run()}>Resume processing</button>}
      </div>

      <ul className="space-y-2">
        {visible.map((item) => (
          <li key={item.id} className="rounded-xl border border-border bg-surface p-3">
            <div className="flex items-start gap-3">
              <input type="checkbox" aria-label={`Select ${item.title}`} checked={selected.includes(item.id)} className="mt-1 h-4 w-4"
                onChange={() => setSelected(selected.includes(item.id) ? selected.filter((id) => id !== item.id) : [...selected, item.id])} />
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => detail?.id === item.id ? setDetail(null) : act(() => open(item.id))}>
                <span className="block break-words font-semibold">{item.title}</span>
                <span className="text-xs text-muted">{subjectName(item.subjectId) || "Subject not set"} · {item.chapters?.length || 0} chapters</span>
                {item.error && <span className="block break-words text-xs text-amber-500">{item.error}</span>}
              </button>
              <span className="chip shrink-0">{label(item.status)}</span>
            </div>

            {detail?.id === item.id && (
              <div className="mt-3 space-y-3 border-t border-border pt-3">
                <div className="flex flex-wrap gap-2">
                  <select aria-label="Subject" value={detail.subjectId} onChange={(event) => patch({ subjectId: event.target.value })} className={`${input} sm:w-72`}>
                    <option value="">Choose subject</option>
                    {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name} ({subject.academicYear})</option>)}
                  </select>
                  {!detail.subjectId && subjectName(detail.subjectSuggestion) && <button type="button" className={button} onClick={() => patch({ subjectId: detail.subjectSuggestion })}>Accept: {subjectName(detail.subjectSuggestion)}</button>}
                  {detail.status === "dismissed"
                    ? <button type="button" className={button} onClick={() => patch({ restore: true })}>Restore</button>
                    : <button type="button" className={button} onClick={() => patch({ dismiss: true })}>Dismiss</button>}
                  {detail.playlistId && <a className={button} href={`/admin/classes?playlistId=${detail.playlistId}`}>Open playlist</a>}
                </div>
                {detail.chapters.map((chapter, index) => (
                  <label key={`${detail.id}-${chapter.key}-${chapter.title}`} className="block text-xs text-muted">Chapter {index + 1} title
                    <input defaultValue={chapter.title} className={input} onBlur={(event) => event.target.value !== chapter.title && patch({ chapters: detail.chapters.map((c) => c.key === chapter.key ? { ...c, title: event.target.value } : c) })} />
                  </label>
                ))}
                {detail.chapters.length > 0 && <button type="button" className={button} onClick={() => patch({ chapters: [...detail.chapters, { key: `c${Math.max(0, ...detail.chapters.map((c) => Number(c.key.slice(1)) || 0)) + 1}`, title: "New chapter" }] })}>Add chapter</button>}
                {detail.skippedYtIds.length > 0 && <p className="text-xs text-muted">{detail.skippedYtIds.length} rejected or skipped video(s).</p>}
                <ul className="space-y-3">
                  {detail.videos.map((video) => (
                    <li key={video.ytId} className="text-sm">
                      <p className="break-words">{video.title}</p>
                      <p className="flex flex-wrap gap-2 text-xs">
                        {video.flags.map((flag, i) => <a key={i} href={flag.href} target="_blank" rel="noreferrer" className="chip">{flag.label}</a>)}
                        {video.foreign && <span className="chip">Other channel: {video.ownerTitle}</span>}
                      </p>
                      <div className="mt-1 flex flex-col gap-2 sm:flex-row">
                        <select aria-label={`Action for ${video.title}`} value={video.action} onChange={(event) => patch({ videos: { [video.ytId]: { action: event.target.value } } })} className={`${input} sm:w-44`}>
                          <option value="include">Include</option>
                          {video.flags.some((flag) => flag.type === "live") && <option value="reuse">Reuse notes</option>}
                          <option value="skip">Skip</option>
                        </select>
                        {detail.chapters.length > 0 && (
                          <select aria-label={`Chapter for ${video.title}`} value={video.chapter} onChange={(event) => patch({ videos: { [video.ytId]: { chapter: event.target.value } } })} className={`${input} sm:w-64`}>
                            <option value="">Extra / Unassigned</option>
                            {detail.chapters.map((chapter, index) => <option key={chapter.key} value={chapter.key}>Chapter {index + 1}: {chapter.title}</option>)}
                          </select>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
