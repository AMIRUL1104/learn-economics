"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import ImportStatus from "./ImportStatus";
import TagFields from "./TagFields";
import { formatDateTime } from "@/lib/channel-ui.mjs";
import { isProvisionalTitle, liveDuplicates, needsTitle, publishBlockers, uniqueFlags } from "@/lib/review-rules.mjs";
import { setQuery, useSessionState } from "@/lib/session-state";

const input = "w-full min-w-0 rounded-lg border border-border bg-surface px-3 py-2 text-sm";
const button = "rounded-lg border border-border px-4 py-2 text-sm font-semibold disabled:opacity-50";
const STATUSES = ["pending_fetch", "staged", "queued", "grouping", "review", "publishing", "published", "waiting", "failed", "review_later", "dismissed"];
const label = (status) => status === "pending_fetch" ? "fetching" : status === "review_later" ? "Review Later" : status;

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
  const router = useRouter();
  const params = useSearchParams();
  const filter = params.get("status") || "";
  const search = params.get("q") || "";
  const openId = params.get("item") || "";
  const setFilter = (value) => setQuery({ status: value });
  const setSearch = (value) => setQuery({ q: value });
  const base = `le:channel:${channel.channelId}`;
  const [selected, setSelected] = useSessionState(`${base}:selected`, []);
  const [titles, setTitles] = useSessionState(`${base}:titles`, {});
  const [blocked, setBlocked] = useSessionState(`${base}:blocked`, []);
  const [scannedAt, setScannedAt] = useState("");
  const [counts, setCounts] = useState({});
  const [log, setLog] = useState([]);
  const logKey = `le:import-log:${channel.channelId}`;
  useEffect(() => { try { setLog(JSON.parse(localStorage.getItem(logKey)) || []); } catch {} }, [logKey]);
  const record = (text) => setLog((current) => {
    const next = [{ at: new Date().toISOString(), text }, ...current].slice(0, 30);
    try { localStorage.setItem(logKey, JSON.stringify(next)); } catch {}
    return next;
  });
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState("Scanning channel...");
  const alive = useRef(true);
  const looping = useRef(false);

  const load = async (id) => {
    const data = await api(`/api/admin/channel-imports/${id}`);
    setItems(data.items);
    setCounts(data.counts);
  };
  const requested = useRef("");
  const open = async (id, job = jobId) => {
    requested.current = id;
    setQuery({ item: id });
    setDetail(await api(`/api/admin/channel-imports/${job}?item=${id}`));
  };
  const close = () => { requested.current = ""; setQuery({ item: "" }); setDetail(null); };
  // Reloads this list, then the server-rendered sidebar counts.
  const sync = async () => { await load(jobId); router.refresh(); };

  // The browser drives the queue, so leaving the page pauses it safely.
  async function run(id = jobId) {
    if (looping.current) return;
    looping.current = true;
    setRunning(true);
    try {
      while (alive.current && looping.current) {
        const result = await api(`/api/admin/channel-imports/${id}/step`, "POST");
        await load(id);
        if (result.idle) { setMessage("Nothing left to process."); record("Queue finished."); break; }
        if (result.busy) { setMessage("Another tab is processing this queue."); break; }
        if (result.paused) { const text = `Paused until ${new Date(result.retryAt).toLocaleString()}. Resume after that.`; setMessage(text); record(text); break; }
        setMessage("Processing...");
      }
    } catch (error) {
      setMessage(error.message);
      record(`Error: ${error.message}`);
    } finally {
      looping.current = false;
      setRunning(false);
    }
  }

  // Uses the cached scan from the DB. YouTube is only listed the first time or on Force Refresh.
  async function start(refresh = false) {
    const url = `/api/admin/channels/${channel.channelId}/scan`;
    try {
      let scan = refresh ? {} : await api(url);
      const fresh = !scan.cached;
      if (fresh) scan = await api(`${url}${refresh ? "?refresh=1" : ""}`, "POST");
      const { id, counts } = scan;
      setJobId(id);
      setScannedAt(scan.scannedAt);
      await load(id);
      const text = fresh ? `Scan: ${counts.found} found, ${counts.added} new, ${counts.alreadyLive} already live, ${counts.alreadyStaged} already staged.` : "Loaded saved channel data.";
      setMessage(text);
      if (fresh) record(text);
      if (!refresh && openId) await open(openId, id).catch(close);
      await run(id);
      router.refresh();
    } catch (error) { setMessage(error.message); record(`Scan failed: ${error.message}`); }
  }

  useEffect(() => {
    alive.current = true;
    start();
    return () => { alive.current = false; };
  }, [channel.channelId]);

  // Back/Forward changes the open item.
  useEffect(() => {
    if (!openId) { requested.current = ""; setDetail(null); }
    else if (jobId && requested.current !== openId) open(openId).catch(close);
  }, [openId]);

  async function act(task) {
    try { await task(); await sync(); } catch (error) { setMessage(error.message); }
  }
  const patch = (body) => act(async () => { await api(`/api/admin/channel-items/${detail.id}`, "PATCH", body); await open(detail.id); });

  async function analyze(ids = selected) {
    const edited = items.filter((item) => ids.includes(item.id) && item.chapters?.length).length;
    if (edited && !window.confirm(`Re-analyze will replace the chapters and tags of ${edited} playlist(s). Continue?`)) return;
    await act(async () => { const { queued } = await api("/api/admin/channel-items/analyze", "POST", { ids }); record(`Analyze: ${queued} of ${ids.length} selected queued.`); close(); });
    await run();
    router.refresh();
  }

  async function skipLive(ids) {
    setRunning(true);
    let skipped = 0;
    const errors = [];
    for (const id of ids) {
      try { skipped += (await api(`/api/admin/channel-items/${id}`, "PATCH", { skipLive: true })).skipped || 0; } catch (error) { errors.push(error.message); }
    }
    setRunning(false);
    setBlocked((current) => current.filter((entry) => !(ids.includes(entry.id) && ["skip", "open"].includes(entry.fix))));
    const text = `Skipped ${skipped} video(s) already in DB across ${ids.length} playlist(s). Live videos were not deleted.${errors.length ? ` Errors: ${errors.join(" | ")}` : ""}`;
    setMessage(text);
    record(text);
    await sync();
    if (detail && ids.includes(detail.id)) await open(detail.id);
  }

  async function generateTitles(id) {
    setMessage("Generating chapter titles with AI...");
    await act(async () => {
      const { generated } = await api(`/api/admin/channel-items/${id}/titles`, "POST");
      setTitles((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !key.startsWith(`${id}:`))));
      setBlocked((current) => current.filter((entry) => !(entry.id === id && entry.fix === "titles")));
      setMessage(`AI suggested ${generated} chapter title(s). Check them before publishing.`);
      await open(id);
    });
  }

  function fixButton({ id, fix }) {
    const [text, onClick] = {
      skip: ["Skip All Duplicates", () => skipLive([id])],
      titles: ["Generate Chapter Titles with AI", () => generateTitles(id)],
      analyze: ["Analyze", () => analyze([id])],
      open: ["Open Review", () => open(id).catch((error) => setMessage(error.message))],
    }[fix] || [];
    return text && <button type="button" className={button} disabled={running} onClick={onClick}>{text}</button>;
  }

  async function publish() {
    if (!window.confirm(`Publish ${selected.length} selected playlist(s) to the live site?`)) return;
    setRunning(true);
    close();
    const errors = [];
    const reasons = [];
    let done = 0;
    for (const id of selected) {
      try {
        const [result] = (await api("/api/admin/channel-items/publish", "POST", { ids: [id] })).results;
        if (result.error) {
          errors.push(`${items.find((item) => item.id === id)?.title}: ${result.error}`);
          reasons.push(...(result.blockers?.length ? result.blockers : [{ code: "error", fix: "open", message: errors.at(-1) }]).map((b) => ({ ...b, id })));
        } else done++;
      } catch (error) { errors.push(error.message); }
    }
    setRunning(false);
    setSelected([]);
    setBlocked(reasons);
    await sync();
    const text = `Published ${done}.${errors.length ? ` Not published: ${errors.join(" | ")}` : ""}`;
    setMessage(text);
    record(text);
  }

  const visible = items.filter((item) => (filter ? item.status === filter : !["review_later", "dismissed"].includes(item.status))
    && item.title.toLowerCase().includes(search.trim().toLowerCase()));

  async function park(later) {
    for (const id of selected) await act(() => api(`/api/admin/channel-items/${id}`, "PATCH", later ? { later: true } : { restore: true }));
    setSelected([]);
    close();
  }
  const subjectName = (id) => subjects.find((subject) => subject.id === id)?.name;
  const editable = (item) => ["staged", "review", "failed", "waiting"].includes(item.status);
  const skipTargets = (selected.length ? items.filter((item) => selected.includes(item.id)) : visible)
    .filter((item) => editable(item) && item.stats?.overlaps).map((item) => item.id);
  const itemError = (item) => item.subjectId && item.error?.startsWith("Confirm the subject") ? "" : item.error;

  const videoRow = (video) => (
    <li key={video.ytId} className="text-sm">
      <p className="break-words">{video.title}</p>
      <p className="flex flex-wrap gap-2 text-xs">
        {uniqueFlags(video.flags).map((flag) => <a key={flag.type} href={flag.href} target="_blank" rel="noreferrer" className="chip">{flag.label}</a>)}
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
            {detail.chapters.map((chapter, index) => <option key={chapter.key} value={chapter.key}>Chapter {index + 1}: {needsTitle(chapter, detail.title) ? "(no real title)" : chapter.title}</option>)}
          </select>
        )}
      </div>
    </li>
  );

  function renderGroup(chapter, index) {
    const videos = detail.videos.filter((v) => (chapter ? v.chapter === chapter.key : !detail.chapters.some((c) => c.key === v.chapter)));
    if (!chapter && !videos.length) return null;
    const draftKey = chapter && `${detail.id}:${chapter.key}`;
    const saved = chapter && (isProvisionalTitle(chapter.title) && needsTitle(chapter, detail.title) ? "" : chapter.title);
    const missing = chapter && needsTitle(chapter, detail.title);
    return (
      <section key={chapter?.key || "extra"} className={`rounded-lg border p-3 ${missing || !chapter ? "border-dashed border-amber-500" : "border-border"}`}>
        <h3 className="text-sm font-bold">{chapter ? `Chapter ${index + 1}` : detail.chapters.length ? "Extra / Unassigned" : "Videos (not grouped yet)"} · {videos.length} videos</h3>
        {chapter && (
          <>
            <input aria-label={`Chapter ${index + 1} title`} value={titles[draftKey] ?? saved} placeholder={`Chapter ${index + 1} (admin preview only)`} className={`${input} mt-1`}
              onChange={(event) => setTitles((current) => ({ ...current, [draftKey]: event.target.value }))}
              onBlur={async () => {
                const value = titles[draftKey];
                if (value === undefined) return;
                if (value !== saved) await patch({ chapters: detail.chapters.map((c) => c.key === chapter.key ? { key: c.key, title: value } : c) });
                setTitles(({ [draftKey]: _, ...rest }) => rest);
              }} />
            <div className="mt-2 space-y-2">
              <TagFields label={`Chapter ${index + 1}`} subjects={subjects} value={{ ...chapter, subjectId: chapter.subjectId || detail.subjectId }}
                onChange={(tags) => patch({ chapters: detail.chapters.map((c) => c.key === chapter.key ? { key: c.key, title: c.title, source: c.source, ...tags } : { key: c.key, title: c.title, source: c.source }) })} />
              {detail.chapters.length > 1 && <button type="button" className={button} onClick={() => patch({ chapters: detail.chapters.map((c) => ({ key: c.key, title: c.title, source: c.source, subjectId: chapter.subjectId || detail.subjectId, relatedSubjectIds: chapter.relatedSubjectIds || [], years: chapter.years || [] })) })}>Copy these tags to all chapters</button>}
            </div>
            <p className={`mt-1 text-xs ${missing ? "text-amber-500" : "text-muted"}`}>
              {missing ? "No real title yet. The number is an admin preview and is never published." : chapter.source === "ai" ? "AI suggestion: edit it, or publish to confirm." : "Real title: will be published."}
            </p>
          </>
        )}
        <ul className="mt-2 space-y-3">{videos.map(videoRow)}</ul>
      </section>
    );
  }

  return (
    <div>
      <button type="button" onClick={onBack} className={button}>← Channels</button>
      <h1 className="mt-3 break-words text-xl font-bold">Import: {channel.title}</h1>
      <ImportStatus items={items} counts={counts} log={log} running={running} message={message}
        onClearLog={() => { setLog([]); try { localStorage.removeItem(logKey); } catch {} }} />
      <div className="my-3 flex flex-wrap items-center gap-2 text-sm">
        <button type="button" className={button} disabled={running || !jobId} onClick={() => start(true)}>Force Refresh / Re-scan</button>
        <span className="text-xs text-muted">Last scan: {formatDateTime(scannedAt) || "—"}. Re-scan adds new playlists and re-fetches unanalyzed or failed ones.</span>
      </div>
      <p className="text-xs text-muted">Skip only leaves a video out of this import (saved in skippedYtIds). It never deletes videos that are already live.</p>
      {blocked.length > 0 && (
        <section role="alert" className="my-3 space-y-2 rounded-xl border border-amber-500 p-3 text-sm">
          <div className="flex items-center justify-between gap-2"><h2 className="font-bold">Not published: what to fix</h2><button type="button" className={button} onClick={() => setBlocked([])}>Dismiss</button></div>
          {blocked.map((entry, i) => <div key={`${entry.id}-${entry.code}-${i}`} className="flex flex-wrap items-center justify-between gap-2"><p className="min-w-0 flex-1 break-words">{entry.message}</p>{fixButton(entry)}</div>)}
        </section>
      )}
      <div className="my-3 flex flex-wrap gap-2">
        <select aria-label="Filter by status" value={filter} onChange={(event) => { setFilter(event.target.value); setSelected([]); }} className={`${input} sm:w-48`}>
          <option value="">Active ({items.filter((item) => !["review_later", "dismissed"].includes(item.status)).length})</option>
          {STATUSES.map((status) => <option key={status} value={status}>{label(status)} ({items.filter((item) => item.status === status).length})</option>)}
        </select>
        <input aria-label="Search playlists" placeholder="Search title, e.g. HSC" value={search} onChange={(event) => { setSearch(event.target.value); setSelected([]); }} className={`${input} sm:w-56`} />
        {filter === "review_later"
          ? <button type="button" className={button} disabled={!selected.length || running} onClick={() => park(false)}>Move back</button>
          : <button type="button" className={button} disabled={!selected.length || running} onClick={() => park(true)}>Review Later</button>}
        <button type="button" className={button} onClick={() => setSelected(selected.length === visible.length ? [] : visible.map((item) => item.id))}>Select all shown</button>
        <button type="button" className={button} disabled={!skipTargets.length || running} onClick={() => skipLive(skipTargets)}>Skip All Already in DB ({skipTargets.length} playlists)</button>
        <button type="button" className={button} disabled={!selected.length || running} onClick={() => analyze()}>Analyze Selected ({selected.length})</button>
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
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => detail?.id === item.id ? close() : open(item.id).catch((error) => setMessage(error.message))}>
                <span className="block break-words font-semibold">{item.title}</span>
                <span className="text-xs text-muted">{subjectName(item.subjectId) || "Subject not set"} · {item.chapters?.length || 0} chapters</span>
                {itemError(item) && <span className="block break-words text-xs text-amber-500">{itemError(item)}</span>}
              </button>
              <span className="chip shrink-0">{label(item.status)}</span>
            </div>

            {detail?.id === item.id && (
              <div className="mt-3 space-y-3 border-t border-border pt-3">
                <div className="flex flex-wrap gap-2">
                  {!["published", "publishing"].includes(detail.status) && <button type="button" className={button} disabled={running} onClick={() => analyze([detail.id])}>{detail.chapters.length ? "Re-run Analyze" : "Analyze"}</button>}
                  {!["published", "review_later", "dismissed"].includes(detail.status) && <button type="button" className={button} onClick={() => patch({ later: true })}>Review Later</button>}
                  {["dismissed", "review_later"].includes(detail.status)
                    ? <button type="button" className={button} onClick={() => patch({ restore: true })}>Restore</button>
                    : <button type="button" className={button} onClick={() => patch({ dismiss: true })}>Dismiss</button>}
                  {detail.playlistId && <a className={button} href={`/admin/classes?playlistId=${detail.playlistId}`}>Open playlist</a>}
                </div>
                {detail.videos.length > 0 && <button type="button" className={button} onClick={() => patch({ chapters: [...detail.chapters, { key: `c${Math.max(0, ...detail.chapters.map((c) => Number(c.key.slice(1)) || 0)) + 1}`, title: "" }] })}>Add chapter</button>}
                {detail.skippedYtIds.length > 0 && <p className="text-xs text-muted">{detail.skippedYtIds.length} rejected or skipped video(s).</p>}
                {editable(detail) && publishBlockers(detail).map((entry) => (
                  <div key={entry.code} className="flex flex-wrap items-center justify-between gap-2 text-sm text-amber-500">
                    <p className="min-w-0 flex-1 break-words">{entry.blocking ? "Blocks publishing: " : "Warning: "}{entry.message}</p>
                    {entry.fix !== "open" && fixButton({ ...entry, id: detail.id })}
                  </div>
                ))}
                {liveDuplicates(detail.videos).length > 0 && !editable(detail) && <p className="text-xs text-muted">Analyze or restore this item to change duplicate handling.</p>}
                {detail.chapters.map(renderGroup)}
                {renderGroup(null)}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
