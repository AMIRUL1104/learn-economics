import Link from "next/link";
import { publicChannelsPage } from "@/lib/data";
import { Empty } from "@/components/Cards";

export const dynamic = "force-dynamic";
export const metadata = { title: "Channels" };

export default async function ChannelsPage({ searchParams }) {
  const { items, page, pages, total } = await publicChannelsPage(searchParams?.page);
  const link = "rounded-lg border border-border bg-surface px-4 py-2 text-sm font-semibold";
  return (
    <>
      <h1 className="text-2xl font-bold">Channels</h1>
      <p className="mb-4 text-sm text-muted">{total} channels with published videos</p>
      {!total && <Empty />}
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
        {items.map((channel) => (
          <Link key={channel.id} href={`/channels/${channel.id}`} className="flex min-w-0 items-center gap-3 rounded-2xl border border-border bg-surface p-4 hover:border-accent">
            {channel.thumbnail && <img src={channel.thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-12 w-12 shrink-0 rounded-full" />}
            <span className="min-w-0"><span className="block break-words font-bold">{channel.name}</span><span className="text-sm text-muted">{channel.playlists} playlists</span></span>
          </Link>
        ))}
      </div>
      {pages > 1 && (
        <nav aria-label="Channel pages" className="mt-6 flex items-center justify-between gap-2">
          {page > 1 ? <Link href={`/channels?page=${page - 1}`} className={link}>Previous</Link> : <span />}
          <span className="text-sm text-muted">Page {page} of {pages}</span>
          {page < pages ? <Link href={`/channels?page=${page + 1}`} className={link}>Next</Link> : <span />}
        </nav>
      )}
    </>
  );
}
