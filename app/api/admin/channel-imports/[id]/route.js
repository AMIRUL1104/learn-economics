import { adminRoute, db } from "@/lib/channel-api";
export const dynamic = "force-dynamic";

// The list omits videos; ?item=<id> returns one item with them.
export const GET = adminRoute(async (request, { params }) => {
  const items = await db.col("channelImportItems");
  const itemId = new URL(request.url).searchParams.get("item");
  if (itemId) {
    const item = await items.findOne({ _id: db.oid(itemId), importId: params.id });
    if (!item) throw new Error("Item not found.");
    return { ...item, _id: undefined, id: String(item._id) };
  }
  const rows = await items.find({ importId: params.id }, { projection: { videos: 0, description: 0 } }).sort({ title: 1 }).toArray();
  const job = await (await db.col("channelImports")).findOne({ _id: db.oid(params.id) });
  return { counts: job?.counts || {}, items: rows.map(({ _id, ...row }) => ({ ...row, id: String(_id) })) };
});
