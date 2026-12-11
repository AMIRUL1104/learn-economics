"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";

export default function SearchBox({ autoFocus, onDone }) {
  const router = useRouter(),
    box = useRef(),
    input = useRef();
  const [q, setQ] = useState(""),
    [res, setRes] = useState(null),
    [show, setShow] = useState(false),
    [searchError, setSearchError] = useState("");
  useEffect(() => {
    const query = q.trim();
    if (!query) {
      setRes(null);
      setSearchError("");
      return;
    }
    const controller = new AbortController();
    setSearchError("");
    const t = setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal: controller.signal });
        if (!response.ok) throw new Error("Search suggestions could not be loaded.");
        setRes(await response.json());
      } catch (error) {
        if (error.name !== "AbortError") {
          setRes({ subjects: [], playlists: [], classes: [] });
          setSearchError(error.message);
        }
      }
    }, 200);
    return () => {
      clearTimeout(t);
      controller.abort();
    };
  }, [q]);
  useEffect(() => {
    const out = (e) =>
      box.current && !box.current.contains(e.target) && setShow(false);
    const key = (e) => {
      if (
        e.key === "/" &&
        !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)
      ) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    document.addEventListener("mousedown", out);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", out);
      document.removeEventListener("keydown", key);
    };
  }, []);
  const close = () => {
    setShow(false);
    onDone?.();
  };
  const go = (e) => {
    e.preventDefault();
    if (q.trim()) {
      close();
      router.push(`/search?q=${encodeURIComponent(q.trim())}`);
    }
  };
  const row = "block rounded-lg px-3 py-2 text-sm hover:bg-bg";
  const empty =
    res && !res.subjects.length && !res.playlists.length && !res.classes.length;
  return (
    <div ref={box} className="relative w-full">
      <form onSubmit={go} className="flex">
        <input
          ref={input}
          autoFocus={autoFocus}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setShow(true);
          }}
          onFocus={() => setShow(true)}
          placeholder="Search classes, subjects, or teachers ( / )"
          className="min-w-0 flex-1 rounded-l-full border border-border bg-surface px-4 py-2 text-sm focus:outline-none focus:ring-0"
        />
        <button
          aria-label="Search"
          className="rounded-r-full border border-l-0 border-border bg-surface px-4 focus:outline-none focus:ring-0"
        >
          <Search size={18} />
        </button>
      </form>
      {show && res && (
        <div className="absolute inset-x-0 top-full z-50 mt-2 max-h-[70vh] overflow-auto rounded-xl border border-border bg-surface p-2 shadow-xl">
          {searchError && <p role="alert" className="p-3 text-sm text-rose-500">{searchError}</p>}
          {empty && <p className="p-3 text-sm text-muted">No results found.</p>}
          {res.subjects.map((s) => (
            <Link
              key={s.id}
              href={`/subject/${s.slug}`}
              onClick={close}
              className={row}
            >
              {s.icon} <b>{s.name}</b>{" "}
              <span className="text-muted">· Subject</span>
            </Link>
          ))}
          {res.playlists.map((p) => (
            <Link
              key={p.id}
              href={`/playlist/${p.id}`}
              onClick={close}
              className={row}
            >
              📚 {p.title} <span className="text-muted">· Playlist</span>
            </Link>
          ))}
          {res.classes.map((c) => (
            <Link
              key={c.id}
              href={`/watch/${c.playlistId}/${c.id}`}
              onClick={close}
              className={row}
            >
              ▶ {c.title}
            </Link>
          ))}
          {!empty && (
            <Link
              href={`/search?q=${encodeURIComponent(q)}`}
              onClick={close}
              className={`${row} font-semibold text-accent`}
            >
              All results and filters →
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
