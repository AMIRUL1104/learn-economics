import crypto from "crypto";
import { NextResponse } from "next/server";
import { col, oid } from "@/lib/db";
import { uploadAuthenticatedPdf, deleteAuthenticatedPdf } from "@/lib/cloudinary";
import { noteSubmissions } from "@/lib/note-submissions";

const MAX_FILE_BYTES = 4 * 1024 * 1024;
const MAX_PER_HOUR = 3;

function publicError(message, status) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request) {
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_FILE_BYTES + 64 * 1024) {
    return publicError("Choose a PDF file no larger than 4 MB.", 413);
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return publicError("Submit a PDF file under 4 MB.", 400);
  }

  if (String(form.get("website") || "").trim()) {
    return publicError("Submission could not be accepted.", 400);
  }

  const classId = String(form.get("classId") || "");
  const classObjectId = oid(classId);
  if (!classObjectId) return publicError("Choose a valid class.", 400);

  const file = form.get("file");
  if (!file || typeof file.arrayBuffer !== "function" || typeof file.name !== "string") {
    return publicError("Choose a PDF file to submit.", 400);
  }
  if (!file.name.toLowerCase().endsWith(".pdf") || file.size < 1 || file.size > MAX_FILE_BYTES) {
    return publicError("Choose a PDF file no larger than 4 MB.", 400);
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
    return publicError("The uploaded file is not a valid PDF.", 400);
  }

  const [classItem, secret] = await Promise.all([
    (await col("classes")).findOne({ _id: classObjectId, status: { $ne: "draft" } }),
    Promise.resolve(process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD),
  ]);
  if (!classItem) return publicError("This class is not available for submissions.", 404);
  const playlist = await (await col("playlists")).findOne({
    _id: oid(classItem.playlistId),
    status: { $ne: "draft" },
  });
  if (!playlist) return publicError("This class is not available for submissions.", 404);
  if (!secret) return publicError("Submissions are temporarily unavailable.", 503);

  const ip = request.headers.get("x-real-ip")
    || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || "unknown";
  const ipHash = crypto.createHmac("sha256", secret).update(ip).digest("hex");
  const submittedAt = new Date();
  const collection = await noteSubmissions();
  const recentCount = await collection.countDocuments({
    ipHash,
    submittedAt: { $gte: new Date(submittedAt.getTime() - 60 * 60 * 1000) },
  });
  if (recentCount >= MAX_PER_HOUR) return publicError("Submission limit reached. Try again later.", 429);

  const contentHash = crypto.createHash("sha256").update(buffer).digest("hex");
  const duplicate = await collection.findOne({
    classId,
    contentHash,
    status: { $in: ["pending", "approved"] },
  });
  if (duplicate) return publicError("This PDF has already been submitted for this class.", 409);

  const publicId = crypto.randomUUID();
  let uploaded;
  try {
    uploaded = await uploadAuthenticatedPdf(buffer, publicId);
  } catch (error) {
    console.error("[note-submission] Cloudinary upload failed:", error);
    return publicError("The PDF could not be stored. Please try again later.", 502);
  }

  const uploadedFormat = String(uploaded?.format || "pdf").toLowerCase();
  if (!uploaded?.public_id || !uploaded.version || uploaded.resource_type !== "image" || uploadedFormat !== "pdf") {
    if (uploaded?.public_id) {
      try {
        await deleteAuthenticatedPdf(uploaded.public_id);
      } catch (error) {
        console.error("[note-submission] Failed to remove invalid Cloudinary upload:", error);
      }
    }
    return publicError("The storage provider returned an invalid PDF result.", 502);
  }

  const fileName = file.name.replace(/[^\w .()-]/g, "_").slice(0, 150) || "class-note.pdf";
  const document = {
    classId,
    publicId: uploaded.public_id,
    resourceType: "image",
    version: uploaded.version,
    format: uploadedFormat,
    fileName: fileName.toLowerCase().endsWith(".pdf") ? fileName : `${fileName}.pdf`,
    contentHash,
    ipHash,
    status: "pending",
    submittedAt,
  };
  try {
    const result = await collection.insertOne(document);
    return NextResponse.json({ id: String(result.insertedId), status: "pending" }, { status: 201 });
  } catch (error) {
    try {
      await deleteAuthenticatedPdf(uploaded.public_id);
    } catch (cleanupError) {
      console.error("[note-submission] Failed to remove orphaned Cloudinary file:", cleanupError);
    }
    throw error;
  }
}
