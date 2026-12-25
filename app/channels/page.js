import Link from "next/link";
import { publicChannels } from "@/lib/data";
import { Empty } from "@/components/Cards";

export const dynamic = "force-dynamic";
export const metadata = { title: "Channels" };

export default async function ChannelsPage() {
  const channels = await publicChannels();
  return (
    <>
      <h1 className="mb-4 text-2xl font-bold">Channels</h1>
      {!channels.length && <Empty />}
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
        {channels.map((channel) => (
          <Link key={channel.id} href={`/channels/${channel.id}`} className="flex min-w-0 items-center gap-3 rounded-2xl border border-border bg-surface p-4 hover:border-accent">
            {channel.thumbnail && <img src={channel.thumbnail} alt="" referrerPolicy="no-referrer" className="h-12 w-12 shrink-0 rounded-full" />}
            <span className="min-w-0"><span className="block break-words font-bold">{channel.name}</span><span className="text-sm text-muted">{channel.playlists} playlists</span></span>
          </Link>
        ))}
      </div>
    </>
  );
}
