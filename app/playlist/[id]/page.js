import { redirect } from "next/navigation";
import { firstClass } from "@/lib/data";
import { Empty } from "@/components/Cards";
export default async function PlaylistPage({ params }) {
  const c = await firstClass(params.id);
  if (c) redirect(`/watch/${params.id}/${c.id}`);
  return <Empty />;
}
