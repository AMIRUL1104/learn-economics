import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { sign } from "@/lib/cloudinary";
import { removeUnusedAsset } from "@/lib/asset-store";
const OK = { "application/pdf": "learn/notes", "image/png": "learn/infographics", "image/jpeg": "learn/infographics", "image/webp": "learn/infographics" };

// Cleans up an upload whose save failed. Assets still referenced in the DB are kept.
export async function DELETE(req) {
  if (!isAdmin()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { url } = await req.json();
  return NextResponse.json({ warning: await removeUnusedAsset(url) });
}

export async function POST(req) {
  if (!isAdmin()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { files } = await req.json();
  const out = [];
  for (const f of files) {
    if (["image/png", "image/jpeg", "image/webp"].includes(f.type) && f.purpose === "subject") out.push(sign("learn/subjects"));
    else if (OK[f.type]) out.push(sign(OK[f.type]));
    else return NextResponse.json({ error: `Unsupported file type: ${f.type}` }, { status: 400 });
  }
  return NextResponse.json({ files: out });
}
