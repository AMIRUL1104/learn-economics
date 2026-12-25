"use client";

import { useEffect, useRef, useState } from "react";

export default function ImageDrop({ url, file, accept, validate, onFile, onRemove }) {
  const input = useRef(null);
  const [preview, setPreview] = useState("");
  const [over, setOver] = useState(false);
  const [error, setError] = useState("");
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    if (!file) return setPreview("");
    const next = URL.createObjectURL(file);
    setPreview(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  const source = preview || url;
  useEffect(() => setBroken(false), [source]);

  async function choose(next) {
    if (!next) return;
    setError("");
    try {
      if (!accept.split(",").includes(next.type)) throw new Error("Use a PNG, JPG or WebP image.");
      await validate(next);
      onFile(next);
    } catch (reason) {
      setError(reason.message);
    }
  }

  return (
    <div className="space-y-2">
      <div
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); choose(e.dataTransfer.files[0]); }}
        className={`rounded-xl border-2 border-dashed p-3 text-center ${over ? "border-accent bg-bg" : "border-border"}`}
      >
        {source && !broken && <img src={source} alt="Subject card preview" onError={() => setBroken(true)} className="mx-auto mb-2 aspect-video w-full max-w-sm rounded-lg object-cover" />}
        {broken && <p className="mb-2 text-sm text-amber-500">The stored image is missing. Upload a new one or remove it.</p>}
        <p className="text-sm text-muted">Drag and drop a 16:9 image here, or</p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <button type="button" onClick={() => input.current.click()} className="rounded-lg border border-border px-3 py-2 text-sm font-semibold">{source ? "Replace Image" : "Choose Image"}</button>
          {source && <button type="button" onClick={() => { setError(""); onRemove(); }} className="rounded-lg border border-border px-3 py-2 text-sm font-semibold text-rose-500">Remove Image</button>}
        </div>
        <input ref={input} type="file" accept={accept} className="hidden" onChange={(e) => { choose(e.target.files[0]); e.target.value = ""; }} />
      </div>
      {(file || source) && <p className="text-xs text-muted">The change is applied when you press Save.</p>}
      {error && <p role="alert" className="text-sm text-rose-500">{error}</p>}
    </div>
  );
}
