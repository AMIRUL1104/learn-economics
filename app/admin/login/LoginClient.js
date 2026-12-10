"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LoginClient() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError("");
    const r = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
    const d = await r.json();
    if (r.ok) router.replace("/admin"); else setError(d.error || "Login failed.");
    setBusy(false);
  }
  return (
    <main className="grid min-h-screen place-items-center bg-bg px-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-xl border border-border bg-surface p-6 shadow-xl">
        <div><h1 className="text-2xl font-bold">Admin Login</h1><p className="mt-1 text-sm text-muted">LearnEconomics Dashboard</p></div>
        <label className="block space-y-1"><span className="text-sm font-semibold">Password</span><input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-lg border border-border bg-bg px-3 py-2" /></label>
        {error && <p role="alert" className="text-sm text-rose-500">{error}</p>}
        <button disabled={busy} className="w-full rounded-lg bg-accent px-4 py-2 font-semibold text-white">{busy ? "Signing in..." : "Log In"}</button>
      </form>
    </main>
  );
}
