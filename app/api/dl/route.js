import { isCloudUrl } from "@/lib/cloudinary";
export async function GET(req) {
  const p = new URL(req.url).searchParams;
  const u = p.get("u") || "";
  if (!isCloudUrl(u)) return new Response("Bad request", { status: 400 });
  const r = await fetch(u);
  if (!r.ok) return new Response("Not found", { status: 404 });
  const name = encodeURIComponent((p.get("n") || "file").replace(/[\r\n"]/g, ""));
  return new Response(r.body, {
    headers: { "Content-Type": r.headers.get("content-type") || "application/octet-stream", "Content-Disposition": `attachment; filename*=UTF-8''${name}` },
  });
}
