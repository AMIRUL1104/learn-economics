"use client";

import { useEffect, useState } from "react";

// useState that survives reload and Back/Forward in this tab. Pass an empty key to disable.
export function useSessionState(key, initial) {
  const [state, setState] = useState({ key: "", value: initial });
  useEffect(() => {
    let value = initial;
    try { const saved = sessionStorage.getItem(key); if (saved !== null) value = JSON.parse(saved); } catch {}
    setState({ key, value });
  }, [key]);
  const set = (next) => setState((current) => {
    const value = typeof next === "function" ? next(current.value) : next;
    try { if (key) sessionStorage.setItem(key, JSON.stringify(value)); } catch {}
    return { ...current, value };
  });
  return [state.value, set, state.key === key];
}

// Writes view state to the URL without a server round trip. Next syncs useSearchParams.
export function setQuery(changes, { push = false } = {}) {
  const url = new URL(window.location.href);
  for (const [name, value] of Object.entries(changes)) value ? url.searchParams.set(name, value) : url.searchParams.delete(name);
  window.history[push ? "pushState" : "replaceState"](null, "", url);
}
