"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Bookmark, Home, LayoutGrid, Menu, Moon, Newspaper, Search, Sun, UserRound, X } from "lucide-react";
import SearchBox from "./SearchBox";
import { STUDENT_PREFERENCES_KEY, STUDENT_YEARS } from "@/lib/preferences";

const NAV = [
  { href: "/", icon: Home, label: "Home" },
  { href: "/subjects", icon: LayoutGrid, label: "Subjects" },
  { href: "/saved", icon: Bookmark, label: "Saved" },
  { href: "/feed", icon: Newspaper, label: "Feed" },
];

export default function Shell({ children }) {
  const path = usePathname();
  const [open, setOpen] = useState(true), [dark, setDark] = useState(true), [s, setS] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [year, setYear] = useState("All"), [notes, setNotes] = useState(""), [preferenceError, setPreferenceError] = useState("");
  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
    try { if (localStorage.getItem("le:side") === "0") setOpen(false); } catch {}
  }, []);
  useEffect(() => setS(false), [path]);
  useEffect(() => {
    if (!profileOpen) return;
    try {
      const saved = JSON.parse(localStorage.getItem(STUDENT_PREFERENCES_KEY) || "{}");
      setYear(STUDENT_YEARS.includes(saved.year) ? saved.year : "All");
      setNotes(typeof saved.notes === "string" ? saved.notes : "");
      setPreferenceError("");
    } catch { setPreferenceError("Could not read saved preferences from this browser."); }
  }, [profileOpen]);
  if (path.startsWith("/admin")) return <>{children}</>;
  const wide = open && !path.startsWith("/watch");
  const side = () => { const n = !open; setOpen(n); try { localStorage.setItem("le:side", n ? "1" : "0"); } catch {} };
  const theme = () => { const d = !dark; setDark(d); document.documentElement.classList.toggle("dark", d); try { localStorage.setItem("theme", d ? "dark" : "light"); } catch {} };
  const on = (h) => (h === "/" ? path === "/" : path === h || path.startsWith(`${h}/`));
  const ib = "grid h-10 w-10 place-items-center rounded-full hover:bg-surface";
  const savePreferences = (e) => {
    e.preventDefault();
    try {
      localStorage.setItem(STUDENT_PREFERENCES_KEY, JSON.stringify({ year, notes: notes.trim() }));
      window.dispatchEvent(new Event("le:student-preferences"));
      setProfileOpen(false);
    } catch { setPreferenceError("Could not save preferences. Check your browser storage settings and try again."); }
  };
  const clearPreferences = () => {
    try {
      localStorage.removeItem(STUDENT_PREFERENCES_KEY);
      setYear("All"); setNotes(""); setPreferenceError("");
      window.dispatchEvent(new Event("le:student-preferences"));
    } catch { setPreferenceError("Could not clear preferences from this browser."); }
  };
  const profileButton = (wideLabel) => (
    <button onClick={() => setProfileOpen(true)} title="Profile"
      className={`flex items-center gap-4 rounded-xl px-3 py-2.5 text-sm font-semibold text-muted hover:bg-surface ${wideLabel ? "" : "justify-center"}`}>
      <UserRound size={20} />{wideLabel && "Profile"}
    </button>
  );
  return (
    <>
      <header className="fixed inset-x-0 top-0 z-40 flex h-14 items-center gap-3 border-b border-border bg-bg/90 px-3 backdrop-blur md:px-4">
        <button onClick={side} aria-label="Toggle menu" className={`${ib} hidden md:grid`}><Menu size={22} /></button>
        <Link href="/" className="text-xl font-bold">Learn<span className="bg-gradient-to-r from-accent to-fuchsia-500 bg-clip-text text-transparent">Economics</span></Link>
        <div className="mx-auto hidden w-full max-w-xl md:block"><SearchBox /></div>
        <div className="ml-auto flex items-center gap-1">
          <button onClick={() => setS(true)} aria-label="Search" className={`${ib} md:hidden`}><Search size={21} /></button>
          <button onClick={theme} aria-label="Toggle theme" className={ib}>{dark ? <Sun size={20} /> : <Moon size={20} />}</button>
        </div>
      </header>
      {s && (
        <div className="fixed inset-x-0 top-0 z-50 flex items-center gap-2 border-b border-border bg-bg p-3 md:hidden">
          <SearchBox autoFocus onDone={() => setS(false)} />
          <button onClick={() => setS(false)} aria-label="Close search" className={ib}><X size={20} /></button>
        </div>
      )}
      <aside className={`fixed bottom-0 left-0 top-14 z-30 hidden flex-col gap-1 overflow-y-auto border-r border-border bg-bg p-3 transition-all md:flex ${wide ? "w-60" : "w-[72px]"}`}>
        {NAV.map(({ href, icon: I, label }) => (
          <Link key={href} href={href} title={label} className={`flex items-center gap-4 rounded-xl px-3 py-2.5 font-semibold hover:bg-surface ${on(href) ? "bg-surface text-accent" : ""} ${wide ? "" : "justify-center"}`}>
            <I size={21} />{wide && label}
          </Link>
        ))}
        <div className="mt-auto">{profileButton(wide)}</div>
      </aside>
      <main className={`pb-28 pt-14 transition-all md:pb-10 ${wide ? "md:pl-60" : "md:pl-[72px]"}`}>
        <div className="mx-auto max-w-[1500px] px-4 py-5 md:px-6">{children}</div>
      </main>
      <nav className="fixed inset-x-2 bottom-3 z-40 flex justify-around rounded-full border border-border bg-surface/95 px-1 py-2 shadow-xl backdrop-blur md:hidden">
        {NAV.map(({ href, icon: I, label }) => (
          <Link key={href} href={href} aria-label={label} className={`grid h-11 w-12 place-items-center rounded-full ${on(href) ? "bg-bg text-accent" : "text-muted"}`}><I size={22} /></Link>
        ))}
        <button onClick={() => setProfileOpen(true)} aria-label="Profile" className="grid h-11 w-12 place-items-center rounded-full text-muted"><UserRound size={22} /></button>
      </nav>
      {profileOpen && (
        <div className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-black/60 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) setProfileOpen(false); }}>
          <form onSubmit={savePreferences} role="dialog" aria-modal="true" aria-labelledby="profile-title" className="my-auto w-full max-w-md space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <h2 id="profile-title" className="text-xl font-bold">Profile</h2>
              <button type="button" onClick={() => setProfileOpen(false)} aria-label="Close profile" className={ib}><X size={20} /></button>
            </div>
            <section className="rounded-xl border border-border bg-bg p-3">
              <h3 className="font-semibold">Profile features coming soon</h3>
              <p className="mt-1 text-sm text-muted">Student profile creation and account features are coming soon. Your localStorage preferences remain active for v1.</p>
            </section>
            <h3 className="font-semibold">Student Preferences</h3>
            <label className="block space-y-1">
              <span className="text-sm font-semibold">Current Academic Year</span>
              <select value={year} onChange={(e) => setYear(e.target.value)} className="w-full rounded-lg border border-border bg-bg px-3 py-2">
                {STUDENT_YEARS.map((option) => <option key={option}>{option}</option>)}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-sm font-semibold">Study notes or preferences (optional)</span>
              <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Focus areas, department, or other notes" className="w-full rounded-lg border border-border bg-bg px-3 py-2" />
            </label>
            {preferenceError && <p role="alert" className="text-sm text-rose-500">{preferenceError}</p>}
            <div className="flex flex-wrap justify-between gap-2">
              <button type="button" onClick={clearPreferences} className="rounded-lg border border-border px-4 py-2 text-sm font-semibold">Clear Preferences</button>
              <div className="flex gap-2">
                <button type="button" onClick={() => setProfileOpen(false)} className="rounded-lg border border-border px-4 py-2 text-sm font-semibold">Cancel</button>
                <button className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white">Save Preferences</button>
              </div>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
