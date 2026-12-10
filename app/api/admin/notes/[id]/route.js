import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { oid } from "@/lib/db";
import { noteSubmissions } from "@/lib/note-submissions";

export async function PATCH(request, { params }) {
  if (!isAdmin()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = oid(params.id);
  if (!id) return NextResponse.json({ error: "Invalid note ID" }, { status: 400 });

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  if (!["approve", "reject"].includes(body.action)) {
    return NextResponse.json({ error: "Choose approve or reject" }, { status: 400 });
  }

  const status = body.action === "approve" ? "approved" : "rejected";
  const result = await (await noteSubmissions()).updateOne(
    { _id: id, status: "pending" },
    { $set: { status, reviewedAt: new Date() } },
  );
  if (!result.matchedCount) {
    return NextResponse.json({ error: "This note is no longer pending review" }, { status: 409 });
  }
  return NextResponse.json({ id: String(id), status });
}
