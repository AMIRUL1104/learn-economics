import ChannelsManager from "@/components/admin/ChannelsManager";
import { adminChannels } from "@/lib/admin-channels";
import { adminEntity } from "@/lib/admin-data";

export const dynamic = "force-dynamic";

export default async function AdminChannelsPage({ searchParams }) {
  const [channels, subjects] = await Promise.all([adminChannels(), adminEntity("subjects")]);
  return <ChannelsManager channels={channels} subjects={subjects} initialChannel={searchParams?.channel || ""} />;
}
