"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BookOpen, ClipboardCheck, GraduationCap, LayoutDashboard, Library, Menu, Sparkles, Tv, UserRound, X } from "lucide-react";

const links = [
  ["/admin", "Overview", LayoutDashboard, null],
  ["/admin/playlists", "All Playlists", Library, "playlists"],
  ["/admin/teachers", "Teachers", UserRound, "teachers"],
  ["/admin/channels", "Channels", Tv, null],
  ["/admin/subjects", "Subjects", GraduationCap, "subjects"],
  ["/admin/classes", "Classes", BookOpen, "classes"],
  ["/admin/discovery", "AI Discovery", Sparkles, "pendingDiscovery"],
  ["/admin/notes", "Note Review", ClipboardCheck, "pendingNotes"],
];
const countFormat = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

export default function AdminNav({ counts }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        aria-label="Open admin navigation"
        className="fixed left-3 top-3 z-50 grid h-10 w-10 place-items-center rounded-lg border border-border bg-surface md:hidden"
      >
        <Menu size={20} />
      </button>
      {mobileOpen && <button aria-label="Close admin navigation" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-40 bg-black/50 md:hidden" />}
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 border-r border-border bg-surface p-4 transition-transform md:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="mb-6 flex items-center justify-between">
          <div><p className="text-lg font-bold">LearnEconomics</p><p className="text-xs text-muted">Admin</p></div>
          <button type="button" onClick={() => setMobileOpen(false)} aria-label="Close admin navigation" className="grid h-9 w-9 place-items-center md:hidden"><X size={20} /></button>
        </div>
        <nav aria-label="Admin sections" className="space-y-1">
          {links.map(([href, label, Icon, countKey]) => {
            const active = href === "/admin" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => { setMobileOpen(false); setGuideOpen(false); }}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold ${active ? "bg-accent text-white" : "hover:bg-bg"}`}
              >
                <Icon size={18} />{label}
                {countKey && <span title={`${counts[countKey]} ${label.toLowerCase()}`} className="ml-auto min-w-6 rounded-full bg-bg/50 px-2 py-0.5 text-center text-xs tabular-nums">{countFormat.format(counts[countKey])}</span>}
              </Link>
            );
          })}
        </nav>
        <button type="button" onClick={() => { setGuideOpen(true); setMobileOpen(false); }} className="mt-6 flex w-full items-center gap-3 rounded-lg border border-border px-3 py-2.5 text-left text-sm font-semibold hover:bg-bg">
          <BookOpen size={18} />Admin Guide
        </button>
      </aside>
      {guideOpen && <div className="fixed inset-0 z-[60] grid place-items-center bg-black/60 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setGuideOpen(false); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="admin-guide-title" className="max-h-[85vh] w-full max-w-xl overflow-auto rounded-xl border border-border bg-surface p-5">
          <div className="flex items-center justify-between"><h2 id="admin-guide-title" className="text-xl font-bold">Admin Guide</h2><button type="button" onClick={() => setGuideOpen(false)} aria-label="Close admin guide" className="grid h-9 w-9 place-items-center rounded-full hover:bg-bg"><X size={19} /></button></div>
          <div className="mt-4 space-y-4 text-sm leading-relaxed">
            <section><h3 className="font-bold">Create content</h3><p>Add Teachers, Subjects, then Playlists. Create a Class and select its playlist and YouTube URL.</p></section>
            <section><h3 className="font-bold">Import from YouTube</h3><p>Add or edit a playlist with a YouTube playlist URL, then save, or use Sync from YouTube on the Classes page. Existing videos are not duplicated.</p></section>
            <section><h3 className="font-bold">Split a playlist</h3><p>Open All Playlists, choose a playlist, select videos, then choose Create Playlist from Selected or Add to Existing Playlist.</p></section>
            <section><h3 className="font-bold">Automatic sync</h3><p>Views and subscribers refresh automatically every 72 hours. Sync Now performs a forced refresh.</p></section>
            <section><h3 className="font-bold">AI Discovery</h3><p>Configure search, channel, and playlist seeds in AI Discovery. Runs are scheduled at 09:00 Asia/Dhaka; all suggestions remain in review until you approve them.</p></section>
          </div>
        </section>
      </div>}
    </>
  );
}
