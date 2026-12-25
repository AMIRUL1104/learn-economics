import Link from "next/link";
import { notFound } from "next/navigation";
import { publicChannel } from "@/lib/data";
import { ClassCard, Empty, Grid } from "@/components/Cards";
import ChannelFilterBar from "@/components/ChannelFilterBar";
import PaginatedGrid from "@/components/PaginatedGrid";

export const dynamic = "force-dynamic";

export default async function ChannelPage({ params, searchParams }) {
  const text = (key) => (typeof searchParams?.[key] === "string" ? searchParams[key] : "");
  const tab = text("tab") === "playlists" ? "playlists" : "videos";
  const year = text("year");
  const limit = Math.min(480, Math.max(24, Number(searchParams?.show) || 24));
  // `playlist` keeps links from the previous layout working.
  const data = await publicChannel(params.id, { tab, year, chapter: text("chapter"), playlistId: text("playlist"), limit });
  if (!data) notFound();
  const { channel, playlists, chapters, chapter, classes, total } = data;
  const more = new URLSearchParams({ ...(year ? { year } : {}), ...(chapter ? { chapter } : {}), show: String(limit + 24) });
  return (
    <>
      <Link href="/channels" className="text-sm text-muted">← All channels</Link>
      <h1 className="mt-2 break-words text-2xl font-bold">{channel.name}</h1>
      <p className="break-words text-sm text-muted">{channel.handle}</p>
      <ChannelFilterBar tab={tab} year={year} chapter={chapter} chapters={chapters} />
      {tab === "playlists" ? (
        playlists.length
          ? <PaginatedGrid key={`${year}:${chapter}`} kind="playlists" items={playlists} />
          : <Empty>No playlists match these filters.</Empty>
      ) : (
        <>
          {!classes.length && <Empty>No videos match these filters.</Empty>}
          <Grid kind="classes">{classes.map((c) => <ClassCard key={c.id} c={c} />)}</Grid>
          {total > classes.length && limit < 480 && (
            <Link scroll={false} href={`/channels/${channel.id}?${more}`} className="mx-auto mt-5 block w-fit rounded-lg border border-border px-4 py-2 font-semibold">Load more</Link>
          )}
        </>
      )}
    </>
  );
}
