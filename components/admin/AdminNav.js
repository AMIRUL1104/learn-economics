"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BookOpen, CircleHelp, ClipboardCheck, GraduationCap, LayoutDashboard, Library, Menu, Sparkles, Tv, UserRound, X } from "lucide-react";

const links = [
  ["/admin", "Overview", LayoutDashboard, null],
  ["/admin/playlists", "All Playlists", Library, "playlists"],
  ["/admin/teachers", "Teachers", UserRound, "teachers"],
  ["/admin/channels", "Channels", Tv, null],
  ["/admin/subjects", "Subjects", GraduationCap, "subjects"],
  ["/admin/classes", "Classes", BookOpen, "classes"],
  ["/admin/discovery", "AI Discovery", Sparkles, "pendingDiscovery"],
  ["/admin/notes", "Note Review", ClipboardCheck, "pendingNotes"],
  ["/admin/guide", "Admin Guide", CircleHelp, null],
];
const countFormat = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

export default function AdminNav({ counts }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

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
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 overflow-y-auto border-r border-border bg-surface p-4 transition-transform md:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>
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
                onClick={() => setMobileOpen(false)}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold ${active ? "bg-accent text-white" : "hover:bg-bg"}`}
              >
                <Icon size={18} />{label}
                {countKey && <span title={`${counts[countKey]} ${label.toLowerCase()}`} className="ml-auto min-w-6 rounded-full bg-bg/50 px-2 py-0.5 text-center text-xs tabular-nums">{countFormat.format(counts[countKey])}</span>}
              </Link>
            );
          })}
        </nav>
      </aside>
    </>
  );
}
