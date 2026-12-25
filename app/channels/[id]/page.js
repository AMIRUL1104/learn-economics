import Link from "next/link";
import { notFound } from "next/navigation";
import { publicChannel } from "@/lib/data";
import { ClassCard, Empty, Grid } from "@/components/Cards";

export const dynamic = "force-dynamic";

export default async function ChannelPage({ params, searchParams }) {
  const playlist = typeof searchParams?.playlist === "string" ? searchParams.playlist : "";
  const limit = Math.min(480, Math.max(24, Number(searchParams?.show) || 24));
  const data = await publicChannel(params.id, playlist, limit);
  if (!data) notFound();
  const { channel, playlists, selected, classes, total } = data;
  const chip = (active) => `max-w-full break-words rounded-full border px-3 py-2 text-sm font-semibold ${active ? "border-accent text-accent" : "border-border"}`;
  return (
    <>
      <Link href="/channels" className="text-sm text-muted">← All channels</Link>
      <h1 className="mt-2 break-words text-2xl font-bold">{channel.name}</h1>
      <p className="text-sm text-muted">{channel.handle}</p>
      {playlists.length > 0 && (
        <nav aria-label="Playlists" className="my-4 flex flex-wrap gap-2">
          <Link href={`/channels/${channel.id}`} className={chip(!selected)}>All videos</Link>
          {playlists.map((p) => <Link key={p.id} href={`/channels/${channel.id}?playlist=${p.id}`} className={chip(selected?.id === p.id)}>{p.title} ({p.count})</Link>)}
        </nav>
      )}
      {!classes.length && <Empty />}
      <Grid kind="classes">{classes.map((c) => <ClassCard key={c.id} c={c} />)}</Grid>
      {total > classes.length && limit < 480 && (
        <Link scroll={false} href={`/channels/${channel.id}?${new URLSearchParams({ ...(selected ? { playlist: selected.id } : {}), show: String(limit + 24) })}`} className="mx-auto mt-5 block w-fit rounded-lg border border-border px-4 py-2 font-semibold">Load more</Link>
      )}
    </>
  );
}
