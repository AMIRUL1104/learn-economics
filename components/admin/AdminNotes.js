"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, ChevronDown, ExternalLink, X } from "lucide-react";
import Spinner from "@/components/admin/Spinner";

export default function AdminNotes({ initialPage }) {
  const router = useRouter();
  const [rows, setRows] = useState(initialPage.rows);
  const [total, setTotal] = useState(initialPage.total);
  const [busyId, setBusyId] = useState("");
  const [busyAction, setBusyAction] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  async function review(note, action) {
    setBusyId(note.id);
    setBusyAction(action);
    setError("");
    try {
      const response = await fetch(`/api/admin/notes/${note.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update this note.");
      setRows((current) => current.filter((item) => item.id !== note.id));
      setTotal((current) => Math.max(0, current - 1));
      router.refresh();
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusyId("");
      setBusyAction("");
    }
  }

  async function loadMore() {
    setLoadingMore(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/notes?skip=${rows.length}&limit=25`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load more notes.");
      setRows((current) => [...current, ...result.rows]);
      setTotal(result.total);
    } catch (reason) {
      setError(reason.message);
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <section>
      <h1 className="mb-1 text-2xl font-bold">Note Moderation</h1>
      <p className="mb-6 text-sm text-muted">{total.toLocaleString()} pending PDF {total === 1 ? "submission" : "submissions"}.</p>
      {error && <p role="alert" className="mb-4 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {!rows.length ? (
        <div className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">No notes are waiting for review.</div>
      ) : (
        <div className="space-y-4">
          {rows.map((note) => (
            <article key={note.id} className="rounded-xl border border-border bg-surface p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <h2 className="font-semibold">{note.fileName}</h2>
                  <p className="mt-1 text-sm text-muted">
                    {note.classTitle}{note.playlistTitle ? ` · ${note.playlistTitle}` : ""}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    Submitted {new Date(note.submittedAt).toLocaleString("en")}
                  </p>
                  {note.playlistId && (
                    <Link href={`/watch/${note.playlistId}/${note.classId}`} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-accent">
                      Open class <ExternalLink size={14} />
                    </Link>
                  )}
                </div>
                <div className="flex shrink-0 gap-2">
                  <button type="button" disabled={!!busyId} onClick={() => review(note, "approve")} className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60">
                    {busyId === note.id && busyAction === "approve" ? <Spinner label="Approving note" size={16} /> : <Check size={16} />}Approve
                  </button>
                  <button type="button" disabled={!!busyId} onClick={() => review(note, "reject")} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-semibold hover:bg-bg disabled:opacity-60">
                    {busyId === note.id && busyAction === "reject" ? <Spinner label="Rejecting note" size={16} /> : <X size={16} />}Reject
                  </button>
                </div>
              </div>
              <details className="group mt-4 border-t border-border pt-3">
                <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold">
                  <ChevronDown size={16} className="transition-transform group-open:rotate-180" />Preview PDF
                </summary>
                <iframe loading="lazy" src={`/api/notes/${note.id}/file`} title={`Preview ${note.fileName}`} className="mt-3 h-[65vh] w-full rounded-lg border border-border bg-white" />
              </details>
            </article>
          ))}
        </div>
      )}
      {rows.length < total && (
        <div className="mt-5 text-center">
          <button type="button" disabled={loadingMore} onClick={loadMore} className="rounded-lg border border-border bg-surface px-4 py-2 text-sm font-semibold disabled:opacity-60">
            {loadingMore ? <Spinner label="Loading notes" size={18} /> : "Load More"}
          </button>
        </div>
      )}
    </section>
  );
}
