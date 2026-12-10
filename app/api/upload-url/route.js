import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { sign } from "@/lib/cloudinary";
const OK = { "application/pdf": "learn/notes", "image/png": "learn/infographics", "image/jpeg": "learn/infographics", "image/webp": "learn/infographics" };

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
