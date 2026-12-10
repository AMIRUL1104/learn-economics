import { playlistsMeta, homepageFeed, subjects } from "@/lib/data";
import { HomeClient } from "@/components/HomeClient";

export default async function Home() {
  const [subs, { list }, initialFeed] = await Promise.all([subjects(), playlistsMeta(), homepageFeed({ offset: 0, limit: 50 })]);
  return <HomeClient subjects={subs} playlists={list} classes={initialFeed.items} classTotal={initialFeed.total} />;
}
