"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CircleAlert, Search, X, Youtube } from "lucide-react";
import AnalyzeDialog from "./channels/AnalyzeDialog";
import ActivityRail from "./channels/ActivityRail";
import ImportProgress from "./channels/ImportProgress";
import PlaylistDetail from "./channels/PlaylistDetail";
import PlaylistRow from "./channels/PlaylistRow";
import PublishDialog from "./channels/PublishDialog";
import StatTiles from "./channels/StatTiles";
import { applyPatch, formatDateTime, nextWork, summarizeItems } from "@/lib/channel-ui.mjs";
import { setQuery, useSessionState } from "@/lib/session-state";

const input = "w-full min-w-0 min-h-11 rounded-lg border border-border bg-surface px-3 py-2 text-sm";
const button = "inline-flex min-h-11 items-center justify-center rounded-lg border border-border px-4 py-2 text-sm font-semibold disabled:opacity-50";
const STATUSES = ["pending_fetch", "fetching", "staged", "queued", "grouping", "review", "publishing", "published", "waiting", "failed", "review_later", "dismissed"];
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
  // Saves run one at a time; the server copy is reloaded after the last one.
  const saves = useRef(Promise.resolve());
  const pending = useRef(0);
  function patch(body) {
    const id = detail.id;
    pending.current++;
    setDetail((current) => (current?.id === id ? applyPatch(current, body) : current));
    saves.current = saves.current.then(async () => {
      let failed = "";
      try { await api(`/api/admin/channel-items/${id}`, "PATCH", body); } catch (error) { failed = error.message; }
      if (--pending.current && !failed) return;
      try {
        if (requested.current === id) await open(id);
        await sync();
      } catch (error) { failed ||= error.message; }
      if (failed) setMessage(failed);
    });
    return saves.current;
  }

  const [analysis, setAnalysis] = useState(null); // { ids, open, stopping }
  const [showActivity, setShowActivity] = useState(false);
  useEffect(() => {
    let saved = null;
    try { saved = localStorage.getItem("le:activity"); } catch {}
    setShowActivity(saved ? saved === "1" : window.innerWidth >= 1280);
  }, []);
  function toggleActivity(show) {
    setShowActivity(show);
    try { localStorage.setItem("le:activity", show ? "1" : "0"); } catch {}
    if (show) setTimeout(() => document.getElementById("activity-panel")?.scrollIntoView({ block: "nearest" }), 0);
  }
  // A step request can take a while, so poll to show which playlist is being processed.
  useEffect(() => {
    if (!running || !analysis?.open) return undefined;
    const timer = setInterval(() => load(jobId).catch(() => {}), 2500);
    return () => clearInterval(timer);
  }, [running, analysis?.open, jobId]);

  async function analyze(ids = selected) {
    await saves.current;
    const edited = items.filter((item) => ids.includes(item.id) && item.chapters?.length).length;
    if (edited && !window.confirm(`Re-analyze will replace the chapters and tags of ${edited} playlist(s). Continue?`)) return;
    let started = false;
    await act(async () => { const { queued } = await api("/api/admin/channel-items/analyze", "POST", { ids }); record(`Analyze: ${queued} of ${ids.length} selected queued.`); close(); started = true; });
    const batch = ids.filter((id) => items.some((item) => item.id === id && editable(item)));
    if (started && batch.length) setAnalysis({ ids: batch, open: true });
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

  const [pub, setPub] = useState(null);
  const stopPublishing = useRef(false);
  const mark = (id, changes) => setPub((current) => current && { ...current, rows: current.rows.map((row) => (row.id === id ? { ...row, ...changes } : row)) });

  // One request per playlist, so each row reports its own result.
  async function publishQueue(rows) {
    stopPublishing.current = false;
    setRunning(true);
    setPub((current) => ({ ...current, stopping: false, running: true }));
    await saves.current;
    const errors = [];
    let done = 0;
    for (const { id, title } of rows) {
      if (stopPublishing.current || !alive.current) break;
      mark(id, { state: "processing", error: "" });
      let error = "", reasons = [];
      try {
        const [result] = (await api("/api/admin/channel-items/publish", "POST", { ids: [id] })).results;
        error = result.error || "";
        if (error) reasons = result.blockers?.length ? result.blockers : [{ code: "error", fix: "open", message: `${title}: ${error}` }];
      } catch (requestError) { error = requestError.message; }
      if (error) errors.push(`${title}: ${error}`); else done++;
      setBlocked((current) => [...current.filter((entry) => entry.id !== id), ...reasons.map((reason) => ({ ...reason, id }))]);
      mark(id, { state: error ? "failed" : "published", error });
    }
    setRunning(false);
    setPub((current) => current && { ...current, running: false });
    const text = `Published ${done}.${errors.length ? ` Not published: ${errors.join(" | ")}` : ""}`;
    setMessage(text);
    record(text);
    try { await sync(); } catch (error) { setMessage(error.message); }
  }

  function publish() {
    if (!window.confirm(`Publish ${selected.length} selected playlist(s) to the live site?`)) return;
    const rows = selected.map((id) => {
      const item = items.find((entry) => entry.id === id);
      return { id, title: item?.title || id, videos: item?.stats?.total ?? "—", state: "queued", error: "" };
    });
    close();
    setSelected([]);
    setPub({ rows, running: true });
    publishQueue(rows);
  }

  const visible = items.filter((item) => (filter ? item.status === filter : !["review_later", "dismissed"].includes(item.status))
    && item.title.toLowerCase().includes(search.trim().toLowerCase()));

  async function park(later) {
    for (const id of selected) await act(() => api(`/api/admin/channel-items/${id}`, "PATCH", later ? { later: true } : { restore: true }));
    setSelected([]);
    close();
  }
  const editable = (item) => ["staged", "review", "failed", "waiting"].includes(item.status);
  const skipTargets = (selected.length ? items.filter((item) => selected.includes(item.id)) : visible)
    .filter((item) => editable(item) && item.stats?.overlaps).map((item) => item.id);
  const itemError = (item) => item.subjectId && item.error?.startsWith("Confirm the subject") ? "" : item.error;

  const work = nextWork(items);
  const count = (status) => items.filter((item) => item.status === status).length;
  const step = work.stage === "fetch" ? 0 : work.stage !== "done" ? 1 : count("published") && !work.counts.review ? 3 : 2;
  const tiles = [
    ["Total videos", items.reduce((n, item) => n + (item.stats?.total || 0), 0)],
    ["New playlists", counts.added || 0, counts.found],
    ["Chapters grouped", items.reduce((n, item) => n + (item.chapters?.length || 0), 0)],
    ["Ready for review", count("review"), items.length],
    ["Published", count("published"), items.length],
  ];

  return (
    <div>
      <header className="mb-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={onBack} className={button}>← Channels</button>
        <h1 className="order-last flex min-w-0 basis-full items-center gap-2 text-xl font-bold md:order-none md:flex-1 md:basis-0"><Youtube className="shrink-0 text-rose-500" /><span className="break-words">Import: {channel.title}</span></h1>
        <button type="button" className={`${button} ml-auto`} disabled={running || !jobId} onClick={() => start(true)}>Force Refresh / Re-scan</button>
      </header>
      <p className="mb-3 text-xs text-muted">Last scan: {formatDateTime(scannedAt) || "—"}. Re-scan adds new playlists and re-fetches unanalyzed or failed ones. Skip only leaves a video out of this import; it never deletes live videos.</p>
      <ImportProgress step={step} message={running && work.title ? `Working on: ${work.title}` : message} />
      <StatTiles tiles={tiles} />
      <div className={`grid grid-cols-1 gap-3 pb-28 ${showActivity ? "xl:grid-cols-[minmax(0,1fr)_17rem]" : ""}`}>
      {showActivity && <ActivityRail onHide={() => toggleActivity(false)} log={log} report={summarizeItems(items, counts)} onClear={() => { setLog([]); try { localStorage.removeItem(logKey); } catch {} }} />}
      <div className="min-w-0">
      {blocked.length > 0 && (
        <section role="alert" className="mb-3 space-y-2 rounded-xl border border-amber-500 bg-amber-500/10 p-3 text-sm">
          <div className="flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 font-bold"><CircleAlert size={18} className="text-amber-500" />Not published: what to fix</h2><button type="button" aria-label="Dismiss" className={`${button} w-11 !px-0`} onClick={() => setBlocked([])}><X size={18} /></button></div>
          {blocked.map((entry, i) => <div key={`${entry.id}-${entry.code}-${i}`} className="flex flex-wrap items-center justify-between gap-2"><p className="min-w-0 flex-1 break-words">{entry.message}</p>{fixButton(entry)}</div>)}
        </section>
      )}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <label className="relative min-w-0 basis-full sm:flex-1 sm:basis-48"><Search size={16} className="absolute left-3 top-3.5 text-muted" />
          <input aria-label="Search playlists" placeholder="Search title, e.g. HSC" value={search} onChange={(event) => { setSearch(event.target.value); setSelected([]); }} className={`${input} !pl-9`} /></label>
        <select aria-label="Filter by status" value={filter} onChange={(event) => { setFilter(event.target.value); setSelected([]); }} className={`${input} !w-auto flex-1 sm:flex-none`}>
          <option value="">Active ({items.filter((item) => !["review_later", "dismissed"].includes(item.status)).length})</option>
          {STATUSES.map((status) => <option key={status} value={status}>{label(status)} ({count(status)})</option>)}
        </select>
        <button type="button" className={`${button} !border-accent !bg-accent text-white max-sm:hidden`} disabled={!selected.length || running} onClick={publish}>Approve &amp; Publish</button>
        {running ? <button type="button" className={button} onClick={() => { looping.current = false; }}>Pause</button>
          : <button type="button" className={button} disabled={!jobId} onClick={() => {
            const ids = items.filter((item) => ["queued", "grouping"].includes(item.status)).map((item) => item.id);
            if (ids.length) setAnalysis({ ids, open: true });
            run();
          }}>Resume processing</button>}
        <details className="relative">
          <summary className={`${button} cursor-pointer list-none`}>Bulk actions ▾</summary>
          <div onClick={(event) => { event.currentTarget.parentElement.open = false; }} className="absolute left-0 z-20 mt-1 grid w-64 max-w-[80vw] gap-1 rounded-xl border border-border bg-surface p-2 shadow-xl sm:left-auto sm:right-0">
            <button type="button" className={button} disabled={!selected.length || running} onClick={() => analyze()}>Analyze Selected ({selected.length})</button>
            <button type="button" className={button} disabled={!selected.length || running} onClick={() => park(filter !== "review_later")}>{filter === "review_later" ? "Move back" : "Review Later"}</button>
            <button type="button" className={button} disabled={!skipTargets.length || running} onClick={() => skipLive(skipTargets)}>Skip All Already in DB ({skipTargets.length} playlists)</button>
          </div>
        </details>
        <button type="button" className={button} onClick={() => setSelected(selected.length === visible.length ? [] : visible.map((item) => item.id))}>Select all shown</button>
      </div>

      <ul className="space-y-2">
        {visible.map((item) => (
          <PlaylistRow key={item.id} item={item} subjects={subjects} status={label(item.status).replace("_", " ")} error={itemError(item)}
            open={detail?.id === item.id} checked={selected.includes(item.id)}
            onCheck={() => setSelected(selected.includes(item.id) ? selected.filter((id) => id !== item.id) : [...selected, item.id])}
            onToggle={() => detail?.id === item.id ? close() : open(item.id).catch((error) => setMessage(error.message))}>
            {detail?.id === item.id && <PlaylistDetail detail={detail} subjects={subjects} editable={editable(detail)} running={running}
              titles={titles} setTitles={setTitles} patch={patch} onAnalyze={() => analyze([detail.id])} fixButton={fixButton} />}
          </PlaylistRow>
        ))}
      </ul>
      </div>
      </div>
      {selected.length > 0 && (
        <div role="group" aria-label="Selected playlists" className="sticky bottom-0 z-20 -mx-4 mt-3 grid grid-cols-3 gap-2 border-t border-border bg-bg p-3 sm:hidden" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
          <button type="button" className={button} disabled={running} onClick={() => park(filter !== "review_later")}>{filter === "review_later" ? "Move back" : "Review Later"}</button>
          <button type="button" className={button} disabled={running} onClick={() => analyze()}>Analyze ({selected.length})</button>
          <button type="button" className={`${button} !border-accent !bg-accent text-white`} disabled={running} onClick={publish}>Publish</button>
        </div>
      )}
      {pub && <PublishDialog rows={pub.rows} running={pub.running} stopping={pub.stopping}
        onPause={() => { stopPublishing.current = true; setPub((current) => ({ ...current, stopping: true })); }}
        onResume={() => publishQueue(pub.rows.filter((row) => row.state === "queued"))}
        onRetry={(id) => publishQueue(pub.rows.filter((row) => row.id === id))}
        onClose={() => setPub(null)} />}
      <div className={`fixed right-3 z-30 flex flex-col items-end gap-2 ${selected.length ? "bottom-24 sm:bottom-4" : "bottom-4"}`} style={{ marginBottom: "env(safe-area-inset-bottom)" }}>
        {analysis && !analysis.open && <button type="button" className={`${button} !border-accent !bg-accent text-white shadow-xl`} onClick={() => setAnalysis({ ...analysis, open: true })}>{running ? "Analyzing… show progress" : "Show analysis"}</button>}
        {!showActivity && <button type="button" aria-expanded={false} className={`${button} !bg-surface shadow-xl`} onClick={() => toggleActivity(true)}>Activity &amp; report{count("failed") > 0 && ` (${count("failed")} failed)`}</button>}
      </div>
      {analysis?.open && <AnalyzeDialog items={items.filter((item) => analysis.ids.includes(item.id))} running={running} stopping={analysis.stopping && running} message={message}
        onPause={() => { looping.current = false; setAnalysis({ ...analysis, stopping: true }); }}
        onResume={() => { setAnalysis({ ...analysis, stopping: false }); run(); }}
        onHide={() => setAnalysis({ ...analysis, open: false })}
        onReview={() => { setAnalysis(null); setFilter("review"); }} />}
    </div>
  );
}
