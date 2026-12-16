"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MoreVertical, Plus, Search } from "lucide-react";
import { thumb } from "@/lib/util";
import AdminEntityForm from "./AdminEntityForm";
import Spinner from "./Spinner";

const input = "w-full rounded-lg border border-border bg-surface px-3 py-2";
const primary = "rounded-lg bg-accent px-4 py-2 font-semibold text-white disabled:opacity-50";

function PlaylistCard({ playlist, busy, onEdit, onDelete }) {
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
            <button type="button" role="menuitem" disabled={busy} onClick={() => { setMenuOpen(false); onDelete(playlist.id); }} className="block w-full rounded px-3 py-2 text-left text-sm text-rose-500 hover:bg-bg disabled:opacity-50">Delete</button>
          </div>
        )}
      </div>
    </article>
  );
}

export default function AdminPlaylists({ initialItems, initialTotal, teachers, subjects, initialSearch = "" }) {
  const [items, setItems] = useState(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [offset, setOffset] = useState(initialItems.length);
  const [hasMore, setHasMore] = useState(initialItems.length < initialTotal);
  const [search, setSearch] = useState(initialSearch);
  const [loading, setLoading] = useState(false);
  const [formItem, setFormItem] = useState(undefined);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const initialSearchRef = useRef(initialSearch);

  useEffect(() => {
    if (initialSearchRef.current === search) {
      initialSearchRef.current = null;
      return undefined;
    }
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const response = await fetch(`/api/admin/playlists?skip=0&limit=30&search=${encodeURIComponent(search)}`);
        if (response.status === 401) { window.location.href = "/admin/login"; return; }
        if (!response.ok) throw new Error("Could not search playlists");
        const page = await response.json();
        const count = Number(response.headers.get("X-Total-Count")) || 0;
        if (!active) return;
        setItems(page);
        setTotal(count);
        setOffset(page.length);
        setHasMore(page.length < count);
      } catch (error) {
        if (active) setMessage(error.message);
      } finally {
        if (active) setLoading(false);
      }
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [search]);

  async function loadMore() {
    if (loading || !hasMore) return;
    setLoading(true);
    try {
      const response = await fetch(`/api/admin/playlists?skip=${offset}&limit=30&search=${encodeURIComponent(search)}`);
      if (response.status === 401) { window.location.href = "/admin/login"; return; }
      if (!response.ok) throw new Error("Could not load more playlists");
      const page = await response.json();
      const count = Number(response.headers.get("X-Total-Count")) || 0;
      setItems((current) => [...current, ...page]);
      setOffset((current) => current + page.length);
      setTotal(count);
      setHasMore(offset + page.length < count);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function reload() {
    const response = await fetch(`/api/admin/playlists?skip=0&limit=30&search=${encodeURIComponent(search)}`);
    if (response.status === 401) { window.location.href = "/admin/login"; return; }
    if (!response.ok) throw new Error("Could not refresh playlists");
    const page = await response.json();
    const count = Number(response.headers.get("X-Total-Count")) || 0;
    setItems(page);
    setTotal(count);
    setOffset(page.length);
    setHasMore(page.length < count);
  }

  async function save(values) {
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/playlists${formItem?.id ? `/${formItem.id}` : ""}`, {
        method: formItem?.id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save playlist");
      const playlistId = formItem?.id || result.id;
      let importResult = null;
      if (String(values.ytPlaylistUrl || "").trim()) {
        setMessage("Playlist saved. Importing all YouTube videos...");
        const importResponse = await fetch("/api/admin/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ playlistId, all: true }),
        });
        importResult = await importResponse.json();
        if (!importResponse.ok) {
          if (!formItem?.id) setFormItem({ ...values, id: playlistId });
          throw new Error(`Playlist saved, but video import failed: ${importResult.error || "Unknown error"}`);
        }
      }
      setFormItem(undefined);
      setMessage(importResult
        ? `Saved and imported ${importResult.added} new classes (${importResult.total} available videos).`
        : "Saved successfully.");
      await reload();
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
      {formItem !== undefined ? (
        <AdminEntityForm key={`playlist-${formItem?.id || "new"}`} entity="playlists" item={formItem} data={lookups} onSave={save} onCancel={() => setFormItem(undefined)} />
      ) : (
        <>
          <label className="relative mb-4 block">
            <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search playlists" className={`${input} pl-9`} />
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((playlist) => (
              <PlaylistCard key={playlist.id} playlist={playlist} busy={busy} onEdit={setFormItem} onDelete={remove} />
            ))}
            {!items.length && <p className="col-span-full py-12 text-center text-muted">{search ? "No playlists found." : "Nothing added yet."}</p>}
            {hasMore && <div className="col-span-full text-center"><p className="mb-2 text-sm text-muted">Showing {items.length} of {total} playlists{search ? " matching your search" : ""}</p><button type="button" onClick={loadMore} disabled={loading} className="rounded-lg border border-border px-4 py-2 text-sm font-semibold disabled:opacity-60">{loading ? <span className="inline-flex items-center gap-2"><Spinner label="Loading playlists" size={16} />Loading...</span> : "Load More"}</button></div>}
            {!hasMore && items.length > 0 && <p className="col-span-full text-center text-sm font-semibold text-muted">All matching playlists loaded</p>}
          </div>
        </>
      )}
    </section>
  );
}
