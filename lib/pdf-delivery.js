function contentDisposition(value, mode) {
  const name = String(value || "note.pdf").replace(/[\r\n"]/g, "_").slice(0, 180) || "note.pdf";
  const fallback = name.replace(/[^\x20-\x7E]/g, "_").replace(/[\\"]/g, "_");
  const encoded = encodeURIComponent(name).replace(/['()*]/g, (char) =>
    `%${char.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return `${mode}; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}

export async function proxyPdf(request, sourceUrl, fileName) {
  const range = request.headers.get("range");
  let upstream;
  try {
    upstream = await fetch(sourceUrl, {
      cache: "no-store",
      headers: range ? { Range: range } : undefined,
    });
  } catch (error) {
    console.error("[pdf-delivery] Cloudinary request failed:", error);
    return new Response("PDF delivery is temporarily unavailable.", { status: 502 });
  }

  const download = new URL(request.url).searchParams.get("download") === "1";
  const headers = new Headers({
    "Content-Type": "application/pdf",
    "Content-Disposition": contentDisposition(fileName, download ? "attachment" : "inline"),
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  for (const name of ["accept-ranges", "content-length", "content-range"]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }

  if (!upstream.ok) {
    console.error(
      `[pdf-delivery] Cloudinary returned ${upstream.status}: ${upstream.headers.get("x-cld-error") || "no provider detail"}`
    );
    return new Response("PDF delivery is unavailable because the storage provider rejected the file.", {
      status: upstream.status,
      headers,
    });
  }

  return new Response(upstream.body, { status: upstream.status, headers });
}
