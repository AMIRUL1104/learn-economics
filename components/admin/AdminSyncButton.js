"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import Spinner from "./Spinner";
import { MANUAL_SYNC_DISABLED, SYNC_PAUSED_NOTE } from "@/lib/flags.mjs";

export default function AdminSyncButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/admin/refresh-stats", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ force: false }),
    }).then(async (response) => {
      const result = await response.json();
      if (response.status === 401) {
        window.location.href = "/admin/login";
        return;
      }
      if (!response.ok) throw new Error(result.error || "Could not check scheduled statistics sync");
    }).catch((error) => {
      if (active) setMessage(error.message);
    });
    return () => { active = false; };
  }, []);

  async function sync() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/refresh-stats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ force: true }),
      });
      const result = await response.json();
      if (response.status === 401) {
        window.location.href = "/admin/login";
        return;
      }
      if (!response.ok) throw new Error(result.error || "Could not sync statistics");
      setMessage(`Synced ${result.classes} classes and ${result.teachers} teachers.`);
      router.refresh();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      {message && <span role="status" className="hidden text-sm text-muted sm:inline">{message}</span>}
      <button type="button" onClick={sync} disabled={busy || MANUAL_SYNC_DISABLED} title={MANUAL_SYNC_DISABLED ? SYNC_PAUSED_NOTE : undefined} className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm font-semibold disabled:opacity-60">
        {busy ? <Spinner label="Syncing statistics" size={16} /> : <RefreshCw size={16} />}
        <span>{busy ? "Syncing" : MANUAL_SYNC_DISABLED ? "Sync Now (paused)" : "Sync Now"}</span>
      </button>
    </div>
  );
}
