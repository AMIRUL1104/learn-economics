"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSessionState } from "@/lib/session-state";
import { MoreVertical, Plus, Search } from "lucide-react";
import { thumb } from "@/lib/util";
import AdminEntityForm from "./AdminEntityForm";
import ChapterReview from "./ChapterReview";
import { DEFAULT_FILTERS, SORTS, filterQuery } from "@/lib/playlist-admin.mjs";
import { ENT } from "@/lib/schema";
import Spinner from "./Spinner";

const input = "w-full rounded-lg border border-border bg-surface px-3 py-2";
const primary = "rounded-lg bg-accent px-4 py-2 font-semibold text-white disabled:opacity-50";

const YEARS = ENT.subjects.fields.find((field) => field.k === "academicYear").opts;

function PlaylistCard({ playlist, subjectName, busy, onEdit, onDelete, onToggleHidden }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuBelow, setMenuBelow] = useState(false);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const menuId = `playlist-actions-${playlist.id}`;

  useEffect(() => {
    if (!menuOpen) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!menuRef.current?.contains(event.target) && !buttonRef.current?.contains(event.target)) setMenuOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [menuOpen]);

  function toggleMenu(event) {
    if (!menuOpen) {
      const rect = event.currentTarget.getBoundingClientRect();
      setMenuBelow(rect.top < 150);
    }
    setMenuOpen((open) => !open);
  }

  return (
    <article className={`relative flex min-w-0 flex-col rounded-xl border border-border bg-surface ${menuOpen ? "z-20" : "z-0"}`}>
      <Link
        href={`/admin/classes?playlistId=${encodeURIComponent(playlist.id)}`}
        aria-label={`View classes in ${playlist.title || "Untitled playlist"}`}
        className="block rounded-t-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
      >
        <div className="aspect-video w-full overflow-hidden rounded-t-xl bg-bg">
          {playlist.firstClass
            ? <img src={thumb(playlist.firstClass.ytId)} alt="" loading="lazy" className="h-full w-full object-cover" />
            : <div className="grid h-full place-items-center text-sm text-muted">No videos in this playlist yet.</div>}
        </div>
        <div className="p-3">
          <p className="line-clamp-2 text-sm text-muted">{playlist.firstClass?.title || "No videos yet"}</p>
          <h2 className="mt-1 line-clamp-2 font-bold">{playlist.title || "Untitled playlist"}</h2>
          <p className="mt-1 text-xs text-muted">{subjectName} · {playlist.videoCount} videos{playlist.status === "draft" && <span className="ml-2 font-semibold text-amber-500">Draft</span>}</p>
        </div>
      </Link>
      <div className="relative mt-auto flex justify-end px-3 pb-3">
        <button
          ref={buttonRef}
          type="button"
          onClick={toggleMenu}
          aria-label={`Actions for ${playlist.title || "playlist"}`}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-controls={menuOpen ? menuId : undefined}
          className="grid h-8 w-8 place-items-center rounded-full hover:bg-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <MoreVertical size={18} />
        </button>
        {menuOpen && (
          <div
            ref={menuRef}
            id={menuId}
            role="menu"
            className={`absolute right-3 z-30 w-40 rounded-lg border border-border bg-surface p-1 shadow-xl ${menuBelow ? "top-11" : "bottom-11"}`}
          >
            <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onEdit(playlist); }} className="block w-full rounded px-3 py-2 text-left text-sm hover:bg-bg">Edit</button>
            <a role="menuitem" href={`/admin/playlists/${playlist.id}/reanalyze`} className="block w-full rounded px-3 py-2 text-left text-sm hover:bg-bg">Re-analyze</a>
            <a role="menuitem" href={`/playlist/${playlist.id}`} target="_blank" rel="noreferrer" className="block w-full rounded px-3 py-2 text-left text-sm hover:bg-bg">View public</a>
            <button type="button" role="menuitem" disabled={busy} onClick={() => { setMenuOpen(false); onToggleHidden(playlist); }} className="block w-full rounded px-3 py-2 text-left text-sm hover:bg-bg disabled:opacity-50">{playlist.status === "draft" ? "Show on site" : "Hide from site"}</button>
            <button type="button" role="menuitem" disabled={busy} onClick={() => { setMenuOpen(false); onDelete(playlist.id); }} className="block w-full rounded px-3 py-2 text-left text-sm text-rose-500 hover:bg-bg disabled:opacity-50">Delete</button>
          </div>
        )}
      </div>
    </article>
  );
}

export default function AdminPlaylists({ initialItems, initialTotal, teachers, subjects, initialFilters }) {
  const [items, setItems] = useState(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [filters, setFilters] = useState(initialFilters);
  const [loading, setLoading] = useState(false);
  const [formItem, setFormItem] = useState(undefined);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [splits, setSplits] = useState([]);
  const router = useRouter();
  const [reviewId, setReviewId] = useSessionState("le:playlists:review", "");
  const [fallback, setFallback] = useState(null);
  const skipFirstLoad = useRef(filterQuery(initialFilters));
  const latest = useRef(0);
  const review = splits.find((split) => split.id === reviewId) || null;
  const setReview = (split) => {
    if (split) setSplits((current) => [split, ...current.filter((s) => s.id !== split.id)]);
    setReviewId(split?.id || "");
  };
  const hasMore = items.length < total;

  async function toggleHidden(playlist) {
    const response = await fetch(`/api/admin/playlists/${playlist.id}/visibility`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hidden: playlist.status !== "draft" }) });
    const data = await response.json();
    setMessage(response.ok ? "Visibility updated." : data.error || "Could not update.");
    await reload();
  }
  const query = filterQuery(filters);
  const filtered = Object.keys(DEFAULT_FILTERS).some((key) => key !== "sort" && filters[key]);
  const setFilter = (key, value) => setFilters((current) => ({ ...current, [key]: value, ...(key === "year" ? { subjectId: "" } : {}) }));

  async function loadSplits() {
    const response = await fetch("/api/admin/chapter-splits");
    if (response.ok) setSplits(await response.json());
  }

  useEffect(() => { loadSplits().catch(() => {}); }, []);

  async function importAsOne() {
    setBusy(true);
    try {
      const response = await fetch("/api/admin/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...fallback, all: true, skipAnalysis: true }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not import playlist");
      setFallback(null);
      setFormItem(undefined);
      setMessage(`Imported ${result.added} new classes as one playlist.`);
      await reload();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  // Only the newest request may update the list.
  async function fetchPage(params, skip = 0) {
    const request = ++latest.current;
    setLoading(true);
    try {
      const response = await fetch(`/api/admin/playlists?skip=${skip}&limit=30&${params}`);
      if (response.status === 401) { window.location.href = "/admin/login"; return; }
      if (!response.ok) throw new Error("Could not load playlists");
      const page = await response.json();
      if (request !== latest.current) return;
      setItems((current) => skip ? [...current, ...page.filter((item) => !current.some((known) => known.id === item.id))] : page);
      setTotal(Number(response.headers.get("X-Total-Count")) || 0);
    } catch (error) {
      if (request === latest.current) setMessage(error.message);
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }

  useEffect(() => {
    if (skipFirstLoad.current === query) {
      skipFirstLoad.current = null;
      return undefined;
    }
    skipFirstLoad.current = null;
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
    const timer = setTimeout(() => fetchPage(query), 250);
    return () => clearTimeout(timer);
  }, [query]);

  const loadMore = () => { if (!loading && hasMore) fetchPage(query, items.length); };
  // Also refreshes the server-rendered sidebar counts.
  const reload = () => { router.refresh(); return fetchPage(query); };

  async function save(values) {
    setBusy(true);
    setFallback(null);
    // A playlist with no videos yet stays hidden until the chapter check passes.
    const hold = !formItem?.firstClass && Boolean(String(values.ytPlaylistUrl || "").trim());
    try {
      const response = await fetch(`/api/admin/playlists${formItem?.id ? `/${formItem.id}` : ""}`, {
        method: formItem?.id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(hold ? { ...values, status: "draft" } : values),
      });
      const result = await response.json();
      if (!response.ok) throw Object.assign(new Error(result.error || "Could not save playlist"), { href: result.duplicate?.href });
      const playlistId = formItem?.id || result.id;
      let importResult = null;
      // Only a playlist with no videos yet is imported; editing never re-pulls videos.
      if (hold) {
        setMessage("Playlist saved. Checking videos for chapters...");
        const importResponse = await fetch("/api/admin/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ playlistId, all: true, ...(hold ? { publishStatus: values.status } : {}) }),
        });
        importResult = await importResponse.json();
        if (!importResponse.ok) {
          if (!formItem?.id) setFormItem({ ...values, id: playlistId });
          setFallback({ playlistId, ...(hold ? { publishStatus: values.status } : {}) });
          throw new Error(`Playlist saved, but video import failed: ${importResult.error || "Unknown error"}`);
        }
      }
      setFormItem(undefined);
      await loadSplits();
      if (importResult?.needsApproval) {
        setReview(importResult.split);
        setMessage("");
        if (!formItem?.id && query) setFilters(DEFAULT_FILTERS);
        else await reload();
        return;
      }
      setMessage(importResult
        ? `Saved and imported ${importResult.added} new classes (${importResult.total} available videos).`
        : "Saved successfully.");
      // A new playlist must be visible: go back to newest first with no filters.
      if (!formItem?.id && query) setFilters(DEFAULT_FILTERS);
      else await reload();
    } finally {
      setBusy(false);
    }
  }

  async function remove(id) {
    if (!confirm("Delete this item? Related playlists or classes may also be deleted.")) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/playlists/${id}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not delete playlist");
      setItems((current) => current.filter((item) => item.id !== id));
      setTotal((current) => Math.max(0, current - 1));
      setMessage("Deleted successfully.");
      router.refresh();
      await loadSplits();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  const lookups = { teachers, subjects };

  return (
    <section>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">All Playlists</h1>
        <button type="button" onClick={() => { setFormItem(null); setMessage(""); }} className={`${primary} inline-flex items-center gap-2`}><Plus size={18} />New Playlist</button>
      </div>
      {message && <p role="status" className="mb-4 rounded-lg border border-border bg-surface px-4 py-3 text-sm">{message}</p>}
      {fallback && !review && <button type="button" disabled={busy} onClick={importAsOne} className="mb-4 rounded-lg border border-border px-4 py-2 text-sm font-semibold disabled:opacity-50">Import as one playlist without the chapter check</button>}
      {!review && formItem === undefined && splits.map((split) => (
        <div key={split.id} className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent bg-surface px-4 py-3 text-sm">
          <span className="min-w-0 break-words"><strong>{split.playlistTitle}</strong> is waiting for chapter approval</span>
          <button type="button" onClick={() => { setReview(split); setMessage(""); }} className={primary}>Review chapters</button>
        </div>
      ))}
      {review ? (
        <ChapterReview
          key={review.id}
          split={review}
          onCancel={() => setReview(null)}
          onApproved={async (result) => {
            setReview(null);
            setMessage(`Approved: ${result.playlists} playlists updated with ${result.videos} videos.`);
            await Promise.all([loadSplits(), reload()]);
          }}
        />
      ) : formItem !== undefined ? (
        <AdminEntityForm key={`playlist-${formItem?.id || "new"}`} entity="playlists" item={formItem} data={lookups} onSave={save} onCancel={() => setFormItem(undefined)} />
      ) : (
        <>
          <label className="relative mb-3 block">
            <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input value={filters.search} onChange={(event) => setFilter("search", event.target.value)} placeholder="Search playlists" className={`${input} pl-9`} />
          </label>
          <div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-3">
            {[
              ["sort", "Sort", SORTS],
              ["year", "Academic year", [["", "Any academic year"], ...YEARS.map((year) => [year, year === "All" ? "General (All years)" : year])]],
              ["subjectId", "Subject", [["", "All subjects"], ...subjects.filter((subject) => !filters.year || (subject.academicYear || "All") === filters.year).map((subject) => [subject.id, subject.name])]],
              ["teacherId", "Teacher", [["", "All teachers"], ["none", "No teacher"], ...teachers.map((teacher) => [teacher.id, teacher.name])]],
              ["lang", "Language", [["", "All languages"], ["বাংলা", "Bengali"], ["English", "English"]]],
              ["status", "Status", [["", "Any status"], ["published", "Published"], ["draft", "Draft"]]],
            ].map(([key, label, options]) => (
              <select key={key} aria-label={label} value={filters[key]} onChange={(event) => setFilter(key, event.target.value)} className={`${input} min-w-0 text-sm`}>
                {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
              </select>
            ))}
          </div>
          <div className="mb-3 flex items-center justify-between gap-2 text-sm text-muted">
            <p aria-live="polite">{loading ? "Loading..." : `${total} playlists`}</p>
            {filtered && <button type="button" onClick={() => setFilters({ ...DEFAULT_FILTERS, sort: filters.sort })} className="font-semibold text-accent">Clear filters</button>}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((playlist) => (
              <PlaylistCard key={playlist.id} playlist={playlist} subjectName={subjects.find((subject) => subject.id === playlist.subjectId)?.name || "No subject"} busy={busy} onEdit={setFormItem} onDelete={remove} onToggleHidden={toggleHidden} />
            ))}
            {!items.length && <p className="col-span-full py-12 text-center text-muted">{filtered ? "No playlists match these filters." : "Nothing added yet."}</p>}
            {hasMore && <div className="col-span-full text-center"><p className="mb-2 text-sm text-muted">Showing {items.length} of {total} playlists</p><button type="button" onClick={loadMore} disabled={loading} className="rounded-lg border border-border px-4 py-2 text-sm font-semibold disabled:opacity-60">{loading ? <span className="inline-flex items-center gap-2"><Spinner label="Loading playlists" size={16} />Loading...</span> : "Load More"}</button></div>}
            {!hasMore && items.length > 0 && <p className="col-span-full text-center text-sm font-semibold text-muted">All matching playlists loaded</p>}
          </div>
        </>
      )}
    </section>
  );
}
