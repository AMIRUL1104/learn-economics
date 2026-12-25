"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, MoreVertical, Plus, Search } from "lucide-react";
import { ENT } from "@/lib/schema";
import { fmtCount, thumb } from "@/lib/util";
import AdminEntityForm from "./AdminEntityForm";
import { MANUAL_SYNC_DISABLED, SYNC_PAUSED_NOTE } from "@/lib/flags.mjs";
import Spinner from "./Spinner";

const input = "w-full rounded-lg border border-border bg-surface px-3 py-2";
const primary = "rounded-lg bg-accent px-4 py-2 font-semibold text-white disabled:opacity-50";

export default function AdminClasses({ initialItems, initialTotal, initialPlaylistId, initialOptions, teachers, subjects }) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [playlistId, setPlaylistId] = useState(initialPlaylistId);
  const [classTotal, setClassTotal] = useState(initialTotal);
  const [classOffset, setClassOffset] = useState(initialItems.length);
  const [classHasMore, setClassHasMore] = useState(initialItems.length < initialTotal);
  const [classLoading, setClassLoading] = useState(false);
  const options = initialOptions;
  const [search, setSearch] = useState("");
  const [visibleLimit, setVisibleLimit] = useState(50);
  const [selectedClasses, setSelectedClasses] = useState([]);
  const [formItem, setFormItem] = useState(undefined);
  const [openActions, setOpenActions] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [split, setSplit] = useState(null);
  const [deleteSelected, setDeleteSelected] = useState(false);
  const [append, setAppend] = useState(null);

  const playlist = options.find((item) => item.id === playlistId);
  const playlistName = (id) => options.find((item) => item.id === id)?.title || "—";
  const teacherName = (id) => teachers.find((item) => item.id === id)?.name || "—";
  const subjectName = (id) => subjects.find((item) => item.id === id)?.name || "—";
  const teacherForPlaylist = (id) => options.find((item) => item.id === id)?.teacherId;
  const visibleItems = items.filter((item) => {
    if (playlistId && item.playlistId !== playlistId) return false;
    if (!search) return true;
    const term = search.toLowerCase();
    return [item.title, item.description, playlistName(item.playlistId), teacherName(teacherForPlaylist(item.playlistId))]
      .some((value) => String(value || "").toLowerCase().includes(term));
  }).slice(0, visibleLimit);
  const lookups = { teachers, subjects, playlistOptions: options };

  async function fetchClasses(id, append = false) {
    const skip = append ? classOffset : 0;
    const filter = id ? `&playlistId=${encodeURIComponent(id)}` : "";
    const response = await fetch(`/api/admin/classes?skip=${skip}&limit=50${filter}`);
    if (response.status === 401) { window.location.href = "/admin/login"; return null; }
    if (!response.ok) throw new Error("Could not load classes");
    const page = await response.json();
    const total = Number(response.headers.get("X-Total-Count")) || 0;
    setItems((current) => append ? [...current, ...page] : page);
    setClassOffset(skip + page.length);
    setClassTotal(total);
    setClassHasMore(skip + page.length < total);
    setVisibleLimit((current) => append ? current + 50 : 50);
    return page;
  }

  async function selectPlaylist(id) {
    setPlaylistId(id);
    setSelectedClasses([]);
    setSearch("");
    setClassLoading(true);
    setMessage("");
    router.replace(id ? `/admin/classes?playlistId=${encodeURIComponent(id)}` : "/admin/classes", { scroll: false });
    try {
      await fetchClasses(id);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setClassLoading(false);
    }
  }

  async function loadMoreClasses() {
    if (classLoading || !classHasMore) return;
    setClassLoading(true);
    try {
      await fetchClasses(playlistId, true);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setClassLoading(false);
    }
  }

  async function save(values) {
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/classes${formItem?.id ? `/${formItem.id}` : ""}`, {
        method: formItem?.id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save class");
      setFormItem(undefined);
      setMessage("Saved successfully.");
      await fetchClasses(playlistId);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function removeClass(id) {
    if (!confirm("Delete this item? Related playlists or classes may also be deleted.")) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/classes/${id}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not delete class");
      setItems((current) => current.filter((item) => item.id !== id));
      setClassTotal((current) => Math.max(0, current - 1));
      setMessage("Deleted successfully.");
      router.refresh();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function syncPlaylist() {
    if (!playlistId) return;
    setBusy(true);
    setMessage("Syncing from YouTube...");
    try {
      const response = await fetch("/api/admin/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playlistId, all: true }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not sync playlist");
      setMessage(result.needsApproval
        ? "Several chapters or extra videos found. Nothing was imported: approve the split in All Playlists."
        : `Added ${result.added} new videos (${result.total} on YouTube).`);
      await fetchClasses(playlistId);
      router.refresh();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function appendToPlaylist(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/playlist-append", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(append),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not add videos");
      setAppend(null);
      setSelectedClasses([]);
      setMessage(`Added ${result.moved} videos.${result.skipped ? ` Skipped ${result.skipped} already in that playlist.` : ""}`);
      await fetchClasses(playlistId);
      router.refresh();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function bulkDeleteSelected() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/bulk-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedClasses }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not delete selected classes");
      setDeleteSelected(false);
      setSelectedClasses([]);
      setMessage(`Deleted ${result.deleted} selected videos.`);
      await fetchClasses(playlistId);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function createSplitPlaylist(event) {
    event.preventDefault();
    if (!split?.title.trim() || !selectedClasses.length) {
      setMessage("Enter a playlist title and select at least one class.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/admin/playlist-split", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(split),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not create playlist");
      setSplit(null);
      setSelectedClasses([]);
      setMessage(`Created playlist with ${result.moved} classes.`);
      await fetchClasses(playlistId);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Classes</h1>
        <button type="button" onClick={() => { setFormItem(null); setMessage(""); }} className={`${primary} inline-flex items-center gap-2`}><Plus size={18} />New Class</button>
      </div>
      {message && <p role="status" className="mb-4 rounded-lg border border-border bg-surface px-4 py-3 text-sm">{message}</p>}
      {formItem !== undefined ? (
        <AdminEntityForm key={`class-${formItem?.id || "new"}`} entity="classes" item={formItem} data={lookups} onSave={save} onCancel={() => setFormItem(undefined)} />
      ) : (
        <>
          <div className="mb-4 space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row">
              <label className="relative min-w-0 flex-1">
                <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search classes, playlists, or teachers" className={`${input} pl-9`} />
              </label>
              <select value={playlistId} onChange={(event) => selectPlaylist(event.target.value)} className={`${input} sm:w-64`}>
                <option value="">All playlists</option>
                {options.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
              </select>
            </div>
            {playlistId && <div className="flex flex-wrap gap-2">
              {playlist?.ytPlaylistUrl && <span className="inline-flex flex-col gap-1"><button type="button" onClick={syncPlaylist} disabled={busy || MANUAL_SYNC_DISABLED} title={SYNC_PAUSED_NOTE} className="rounded-lg border border-border px-4 py-2 font-semibold disabled:opacity-60">{busy ? <Spinner label="Syncing videos" size={16} /> : "Sync from YouTube (paused)"}</button><span className="text-xs text-muted">{SYNC_PAUSED_NOTE}</span></span>}
              {selectedClasses.length > 0 && <>
                <button type="button" onClick={() => {
                  const source = options.find((item) => item.id === items.find((item) => item.id === selectedClasses[0])?.playlistId);
                  setSplit({ title: "", teacherId: "", subjectId: source?.subjectId || "", classIds: selectedClasses });
                }} className={primary}>Create Playlist from Selected</button>
                <button type="button" onClick={() => { setMessage(""); setAppend({ targetId: "", classIds: selectedClasses }); }} className="rounded-lg border border-accent px-4 py-2 font-semibold">Add to Existing Playlist</button>
                <button type="button" onClick={() => setDeleteSelected(true)} className="rounded-lg border border-rose-500 px-4 py-2 font-semibold text-rose-500">Delete Selected</button>
              </>}
            </div>}
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            {visibleItems.map((item) => (
              <article key={item.id} className="relative flex h-full flex-col overflow-hidden rounded-xl border border-border bg-surface">
                {playlistId && <label className="absolute left-2 top-2 z-10 grid h-7 w-7 place-items-center rounded-md bg-black/70"><input type="checkbox" aria-label={`Select ${item.title}`} checked={selectedClasses.includes(item.id)} onChange={(event) => setSelectedClasses((current) => event.target.checked ? [...current, item.id] : current.filter((id) => id !== item.id))} /></label>}
                <div className="aspect-video w-full bg-bg"><img src={thumb(item.ytId)} alt="" loading="lazy" className="h-full w-full object-cover" /></div>
                <div className="flex flex-1 flex-col p-3">
                  <h2 className="line-clamp-2 text-sm font-bold">{item.title}</h2>
                  <p className="mt-1 line-clamp-1 text-xs text-muted">{playlistName(item.playlistId)} · {subjectName(item.subjectId || "")}</p>
                  <p className="mt-1 text-xs text-muted">Teacher: {teacherName(teacherForPlaylist(item.playlistId))}</p>
                  <p className="mt-2 flex items-center gap-1 text-xs font-semibold"><Eye size={13} />{fmtCount(item.views || 0)}</p>
                  <div className="relative mt-auto flex justify-end pt-2">
                    <button type="button" onClick={() => setOpenActions(openActions === item.id ? null : item.id)} aria-label={`Actions for ${item.title}`} className="grid h-8 w-8 place-items-center rounded-full hover:bg-bg"><MoreVertical size={18} /></button>
                    {openActions === item.id && <div className="absolute bottom-9 right-0 z-20 w-44 rounded-lg border border-border bg-surface p-1 shadow-xl">
                      <button type="button" onClick={() => { setOpenActions(null); setFormItem(item); }} className="block w-full rounded px-3 py-2 text-left text-sm hover:bg-bg">Edit</button>
                      <button type="button" onClick={() => { setOpenActions(null); setMessage(""); setAppend({ targetId: "", classIds: [item.id] }); }} className="block w-full rounded px-3 py-2 text-left text-sm hover:bg-bg">Add to playlist</button>
                      <button type="button" disabled={busy} onClick={() => { setOpenActions(null); removeClass(item.id); }} className="block w-full rounded px-3 py-2 text-left text-sm text-rose-500 hover:bg-bg">Delete</button>
                    </div>}
                  </div>
                </div>
              </article>
            ))}
            {!visibleItems.length && <p className="col-span-full py-12 text-center text-muted">{classLoading ? <Spinner label="Loading classes" size={24} /> : "No classes found."}</p>}
          </div>
          {classHasMore && <div className="mt-5 text-center"><p className="mb-2 text-sm text-muted">Showing {items.length} of {classTotal} classes</p><button type="button" onClick={loadMoreClasses} disabled={classLoading} className="rounded-lg border border-border px-4 py-2 text-sm font-semibold disabled:opacity-60">{classLoading ? <span className="inline-flex items-center gap-2"><Spinner label="Loading classes" size={16} />Loading...</span> : "Load More"}</button></div>}
        </>
      )}
      {deleteSelected && <div className="fixed inset-0 z-[60] grid place-items-center bg-black/60 p-4"><div role="dialog" aria-modal="true" className="w-full max-w-sm space-y-4 rounded-xl border border-border bg-surface p-5"><h2 className="text-xl font-bold">Delete selected videos?</h2><p className="text-sm text-muted">This permanently deletes {selectedClasses.length} selected video(s) from the database.</p><div className="flex justify-end gap-2"><button type="button" onClick={() => setDeleteSelected(false)} className="rounded-lg border border-border px-4 py-2 font-semibold">Cancel</button><button type="button" onClick={bulkDeleteSelected} disabled={busy} className="rounded-lg bg-rose-600 px-4 py-2 font-semibold text-white">{busy ? <Spinner label="Deleting selected videos" size={16} /> : `Delete ${selectedClasses.length}`}</button></div></div></div>}
      {append && <div className="fixed inset-0 z-[60] grid place-items-center bg-black/60 p-4"><form onSubmit={appendToPlaylist} role="dialog" aria-modal="true" aria-labelledby="append-title" className="w-full max-w-lg space-y-4 rounded-xl border border-border bg-surface p-5">
        <h2 id="append-title" className="text-xl font-bold">Add to Existing Playlist</h2>
        <p className="text-sm text-muted">{append.classIds.length} video(s) will move to the end of the chosen playlist.</p>
        <label className="block space-y-1"><span className="text-sm font-semibold">Target playlist *</span><select required value={append.targetId} onChange={(event) => setAppend({ ...append, targetId: event.target.value })} className={input}>
          <option value="">— Select —</option>
          {options.filter((option) => !append.classIds.every((id) => items.find((item) => item.id === id)?.playlistId === option.id)).map((option) => <option key={option.id} value={option.id}>{option.title} ({subjectName(option.subjectId)}{option.status === "draft" ? ", draft" : ""})</option>)}
        </select></label>
        {message && <p role="alert" className="text-sm text-rose-500">{message}</p>}
        <div className="flex justify-end gap-2"><button type="button" onClick={() => setAppend(null)} className="rounded-lg border border-border px-4 py-2 font-semibold">Cancel</button><button disabled={busy || !append.targetId} className={primary}>{busy ? <Spinner label="Adding videos" size={16} /> : "Add videos"}</button></div>
      </form></div>}
      {split && <div className="fixed inset-0 z-[60] grid place-items-center bg-black/60 p-4"><form onSubmit={createSplitPlaylist} role="dialog" aria-modal="true" className="w-full max-w-lg space-y-4 rounded-xl border border-border bg-surface p-5">
        <div className="flex items-center justify-between"><h2 className="text-xl font-bold">Create Playlist from Selected</h2><button type="button" onClick={() => setSplit(null)} className="grid h-9 w-9 place-items-center rounded-full hover:bg-bg">×</button></div>
        <p className="text-sm text-muted">{split.classIds.length} selected classes</p>
        <label className="block space-y-1"><span className="text-sm font-semibold">Playlist Title *</span><input required value={split.title} onChange={(event) => setSplit((current) => ({ ...current, title: event.target.value }))} className={input} placeholder="Chapter title" /></label>
        <label className="block space-y-1"><span className="text-sm font-semibold">Instructor / Teacher (optional)</span><select value={split.teacherId} onChange={(event) => setSplit((current) => ({ ...current, teacherId: event.target.value }))} className={input}><option value="">No teacher selected</option>{teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.name}</option>)}</select></label>
        <div className="max-h-40 overflow-auto rounded-lg border border-border p-3 text-sm">{split.classIds.map((id) => <p key={id} className="py-1">{items.find((item) => item.id === id)?.title}</p>)}</div>
        {message && <p role="alert" className="text-sm text-rose-500">{message}</p>}
        <div className="flex justify-end gap-2"><button type="button" onClick={() => setSplit(null)} className="rounded-lg border border-border px-4 py-2 font-semibold">Cancel</button><button disabled={busy} className={primary}>{busy ? <Spinner label="Creating playlist" size={16} /> : "Create Playlist"}</button></div>
      </form></div>}
    </section>
  );
}
