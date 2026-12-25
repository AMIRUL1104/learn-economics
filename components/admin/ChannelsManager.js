"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { setQuery } from "@/lib/session-state";
import ChannelImport from "./ChannelImport";
import ChannelJsonModal from "./ChannelJsonModal";
import { CHANNEL_SORTS, filterChannels, formatDate, formatDateTime } from "@/lib/channel-ui.mjs";

export default function ChannelsManager({ channels, subjects }) {
  const router = useRouter();
  const params = useSearchParams();
  // The URL is the state, so reload and Back/Forward restore the view.
  const active = channels.find((channel) => channel.channelId === params.get("channel"));
  const [error, setError] = useState("");
  const search = params.get("cq") || "";
  const sort = params.get("sort") || "az";
  const setSearch = (value) => setQuery({ cq: value });
  const setSort = (value) => setQuery({ sort: value === "az" ? "" : value });
  const [adding, setAdding] = useState(false);
  const [details, setDetails] = useState(null);
  const shown = filterChannels(channels, search, sort);
  const control = "min-w-0 rounded-lg border border-border bg-surface px-3 py-2 text-sm";

  async function remove(channel) {
    if (!window.confirm(`Remove ${channel.title}? Published playlists stay.`)) return;
    const response = await fetch(`/api/admin/channels/${channel.channelId}`, { method: "DELETE" });
    if (!response.ok) setError("Could not remove the channel.");
    router.refresh();
  }

  if (active) return <ChannelImport channel={active} subjects={subjects} onBack={() => { setQuery({ channel: "", status: "", q: "", item: "" }, { push: true }); router.refresh(); }} />;

  return (
    <div>
      <h1 className="text-2xl font-bold">Channels</h1>
      <p className="mt-1 text-sm text-muted">{shown.length} of {channels.length} channels</p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input aria-label="Search channels" placeholder="Search name or tag" value={search} onChange={(event) => setSearch(event.target.value)} className={`${control} sm:flex-1`} />
        <select aria-label="Sort channels" value={sort} onChange={(event) => setSort(event.target.value)} className={control}>
          {CHANNEL_SORTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <button type="button" onClick={() => setAdding(true)} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white">Add / Import Channels (JSON)</button>
      </div>
      {adding && <ChannelJsonModal channels={channels} onClose={() => setAdding(false)} onSaved={() => router.refresh()} />}
      {error && <p role="alert" className="mt-2 text-sm text-rose-500">{error}</p>}
      {!channels.length && <p className="mt-4 rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted">No channels yet.</p>}
      <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
        {shown.map((channel) => (
          <article key={channel.channelId} className="min-w-0 rounded-xl border border-border bg-surface p-4">
            <div className="flex gap-3">
              {channel.thumbnail && <img src={channel.thumbnail} alt="" referrerPolicy="no-referrer" loading="lazy" className="h-12 w-12 shrink-0 rounded-full" />}
              <div className="min-w-0">
                <h2 className="break-words font-bold">{channel.title}</h2>
                <a href={`https://www.youtube.com/channel/${channel.channelId}`} target="_blank" rel="noreferrer" className="break-all text-sm text-accent">{channel.handle || channel.channelId}</a>
              </div>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-sm min-[420px]:grid-cols-3">
              {[["Public playlists", channel.playlistCount ?? "—"], ["Imported", channel.imported], ["Last scan", formatDateTime(channel.lastScanned) || "Never"]].map(([label, value]) => (
                <div key={label}><dt className="text-xs text-muted">{label}</dt><dd className="font-semibold">{value}</dd></div>
              ))}
            </dl>
            {details === channel.channelId && (
              <dl className="mt-3 space-y-2 border-t border-border pt-3 text-sm">
                {[["Handle", channel.handle], ["Channel ID", channel.channelId], ["Teacher", channel.teacher], ["Tags", channel.tags.join(", ")], ["Notes", channel.notes], ["Verified", formatDate(channel.verified)]].map(([label, value]) => (
                  <div key={label}><dt className="text-xs text-muted">{label}</dt><dd className="break-all">{value || "—"}</dd></div>
                ))}
              </dl>
            )}
            <button type="button" aria-expanded={details === channel.channelId} onClick={() => setDetails(details === channel.channelId ? null : channel.channelId)} className="mt-3 w-full rounded-lg border border-border px-4 py-2 text-sm font-semibold">{details === channel.channelId ? "Hide details" : "Details"}</button>
            <button type="button" onClick={() => setQuery({ channel: channel.channelId }, { push: true })} className="mt-3 w-full rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white">Import All Playlists</button>
            <button type="button" onClick={() => remove(channel)} className="mt-2 text-sm text-rose-500">Remove channel</button>
          </article>
        ))}
      </div>
    </div>
  );
}
