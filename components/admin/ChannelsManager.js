"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import ChannelImport from "./ChannelImport";

export default function ChannelsManager({ channels, subjects, initialChannel }) {
  const router = useRouter();
  const [active, setActive] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => { setActive(channels.find((channel) => channel.channelId === initialChannel) || null); }, [initialChannel]);

  async function remove(channel) {
    if (!window.confirm(`Remove ${channel.title}? Published playlists stay.`)) return;
    const response = await fetch(`/api/admin/channels/${channel.channelId}`, { method: "DELETE" });
    if (!response.ok) setError("Could not remove the channel.");
    router.refresh();
  }

  if (active) return <ChannelImport channel={active} subjects={subjects} onBack={() => { setActive(null); router.refresh(); }} />;

  return (
    <div>
      <h1 className="text-2xl font-bold">Channels</h1>
      <p className="mt-1 text-sm text-muted">{channels.length} channels. Add more with <code className="break-all">npm run seed:channels</code>.</p>
      {error && <p role="alert" className="mt-2 text-sm text-rose-500">{error}</p>}
      {!channels.length && <p className="mt-4 rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted">No channels yet.</p>}
      <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
        {channels.map((channel) => (
          <article key={channel.channelId} className="min-w-0 rounded-xl border border-border bg-surface p-4">
            <div className="flex gap-3">
              {channel.thumbnail && <img src={channel.thumbnail} alt="" referrerPolicy="no-referrer" loading="lazy" className="h-12 w-12 shrink-0 rounded-full" />}
              <div className="min-w-0">
                <h2 className="break-words font-bold">{channel.title}</h2>
                <a href={`https://www.youtube.com/channel/${channel.channelId}`} target="_blank" rel="noreferrer" className="break-all text-sm text-accent">{channel.handle || channel.channelId}</a>
                <p className="text-xs text-muted">{channel.teacher ? `Teacher: ${channel.teacher}` : "No teacher linked"}</p>
              </div>
            </div>
            {channel.tags.length > 0 && <ul aria-label="Tags" className="mt-3 flex flex-wrap gap-2">{channel.tags.map((tag) => <li key={tag} className="chip">{tag}</li>)}</ul>}
            {channel.notes && <p className="mt-2 break-words text-sm text-muted">{channel.notes}</p>}
            <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
              {[["Public playlists", channel.playlistCount ?? "—"], ["Imported", channel.imported], ["Last scan", channel.lastScanned || "Never"]].map(([label, value]) => (
                <div key={label}><dt className="text-xs text-muted">{label}</dt><dd className="font-semibold">{value}</dd></div>
              ))}
            </dl>
            <p className="mt-2 text-xs text-muted">Verified {channel.verified || "—"}</p>
            <button type="button" onClick={() => setActive(channel)} className="mt-3 w-full rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white">Import All Playlists</button>
            <button type="button" onClick={() => remove(channel)} className="mt-2 text-sm text-rose-500">Remove channel</button>
          </article>
        ))}
      </div>
    </div>
  );
}
