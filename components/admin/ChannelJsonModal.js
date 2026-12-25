"use client";

import { useState } from "react";
import { validateChannelJson } from "@/lib/channel-ui.mjs";

const EXAMPLE = '[\n  { "handle": "@channel", "title": "Exact channel title", "tags": ["economics"], "notes": "" }\n]';

export default function ChannelJsonModal({ channels, onClose, onSaved }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const { rows, errors } = validateChannelJson(text, channels);

  async function save() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/channels/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ json: text }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not add channels");
      setReport(result);
      onSaved();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-black/60 p-3">
      <div role="dialog" aria-modal="true" aria-labelledby="json-title" className="mx-auto max-w-xl space-y-3 rounded-xl border border-border bg-surface p-4">
        <h2 id="json-title" className="text-lg font-bold">Add / Import Channels (JSON)</h2>
        <textarea aria-label="Channel JSON" rows={10} value={text} spellCheck={false} placeholder={EXAMPLE}
          onChange={(event) => { setText(event.target.value); setReport(null); }} className="w-full rounded-lg border border-border bg-bg p-3 font-mono text-sm" />
        <div aria-live="polite" className="text-sm">
          {errors.map((message) => <p key={message} className="break-words text-rose-500">{message}</p>)}
          {!report && rows.length > 0 && <p className="text-muted">{rows.length} channel(s) look valid. YouTube checks them on save.</p>}
          {error && <p className="text-rose-500">{error}</p>}
          {report && <><p className="font-semibold">Added {report.inserted} of {report.results.length}.</p>
            {report.results.map((r) => <p key={r.row} className="break-words">{r.row}. {r.status}: {r.reason}</p>)}</>}
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-border px-4 py-2 text-sm font-semibold">Close</button>
          <button type="button" onClick={save} disabled={busy || !rows.length || Boolean(report)} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Verifying..." : "Save"}</button>
        </div>
      </div>
    </div>
  );
}
