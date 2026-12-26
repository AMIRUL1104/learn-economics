"use client";

import { useState } from "react";
import { ENT } from "@/lib/schema";
import ImageDrop from "./ImageDrop";
import TagFields from "./TagFields";
import Spinner from "./Spinner";

const input = "w-full rounded-lg border border-border bg-surface px-3 py-2";
const primary = "rounded-lg bg-accent px-4 py-2 font-semibold text-white disabled:opacity-50";

async function upload(files, purpose) {
  if (!files.length) return [];
  const response = await fetch("/api/upload-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ files: files.map((file) => ({ type: file.type, purpose })) }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Could not prepare upload");
  return Promise.all(data.files.map(async (url, index) => {
    const formData = new FormData();
    formData.append("file", files[index]);
    formData.append("api_key", url.apiKey);
    formData.append("timestamp", url.timestamp);
    formData.append("signature", url.signature);
    formData.append("folder", url.folder);
    const result = await fetch(`https://api.cloudinary.com/v1_1/${url.cloudName}/auto/upload`, { method: "POST", body: formData });
    const uploaded = await result.json();
    if (!result.ok) throw new Error(uploaded.error?.message || "Upload failed");
    return uploaded.secure_url;
  }));
}

function validate16x9(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      if (Math.abs(image.naturalWidth / image.naturalHeight - 16 / 9) > 0.02) reject(new Error("Subject images must use a 16:9 aspect ratio."));
      else resolve();
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read the selected image."));
    };
    image.src = url;
  });
}

export default function AdminEntityForm({ entity, item, data, onSave, onCancel }) {
  const fields = ENT[entity].fields;
  const [values, setValues] = useState(() => {
    const initial = item
      ? { ...item }
      : Object.fromEntries(fields.map((field) => [field.k, field.def ?? (field.t === "select" ? field.opts[0] : field.t === "files" ? [] : "")]));
    if (item?.ytId) initial.yt = `https://youtu.be/${item.ytId}`;
    return initial;
  });
  const [files, setFiles] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [errorHref, setErrorHref] = useState("");

  function setValue(field, value) {
    setValues((current) => {
      const next = { ...current, [field.k]: value };
      if (entity === "subjects" && field.k === "name" && !item) {
        next.slug = String(value).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      }
      return next;
    });
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setErrorHref("");
    let uploadedImage = "";
    try {
      const prepared = { ...values };
      for (const field of fields) {
        const selectedFiles = files[field.k];
        if (!selectedFiles?.length) continue;
        if (entity === "subjects" && field.k === "imageUrl") await validate16x9(selectedFiles[0]);
        const urls = await upload(selectedFiles, entity === "subjects" && field.k === "imageUrl" ? "subject" : undefined);
        prepared[field.k] = field.t === "files" ? urls : urls[0];
        if (entity === "subjects" && field.k === "imageUrl") uploadedImage = urls[0];
      }
      await onSave(prepared);
    } catch (submitError) {
      if (uploadedImage) await fetch("/api/upload-url", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: uploadedImage }) }).catch(() => {});
      setError(submitError.message);
      setErrorHref(submitError.href || "");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="max-w-2xl space-y-4 rounded-xl border border-border bg-surface p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">{item ? "Edit" : "Create"} {ENT[entity].label}</h2>
        <button type="button" onClick={onCancel} aria-label="Close form" className="grid h-9 w-9 place-items-center rounded-full hover:bg-bg">×</button>
      </div>
      {fields.map((field) => {
        const value = values[field.k];
        let control;
        if (field.t === "area") {
          control = <textarea rows={3} value={value || ""} onChange={(event) => setValue(field, event.target.value)} className={input} />;
        } else if (field.t === "select") {
          control = <select value={value || ""} onChange={(event) => setValue(field, event.target.value)} className={input}>
            {field.opts.map((option) => <option key={option} value={option}>{field.optLabels?.[option] || option}</option>)}
          </select>;
        } else if (entity === "playlists" && field.k === "subjectId") {
          return <div key={field.k} className="space-y-1"><span className="text-sm font-semibold">Subject(s) and academic year(s) *</span>
            <TagFields subjects={data.subjects || []} value={values} onChange={(tags) => setValues((current) => ({ ...current, ...tags }))} />
          </div>;
        } else if (field.ref) {
          const options = field.ref === "playlists" ? data.playlistOptions : data[field.ref];
          control = <select value={value || ""} onChange={(event) => setValue(field, event.target.value)} className={input}>
            <option value="">— Select —</option>
            {(options || []).map((option) => <option key={option.id} value={option.id}>{option[ENT[field.ref].title]}</option>)}
          </select>;
        } else if (entity === "subjects" && field.k === "imageUrl") {
          // A div, not a label: a label would forward clicks on "Remove Image" to the file input.
          return <div key={field.k} className="space-y-1"><span className="text-sm font-semibold">{field.l}</span>
            <ImageDrop url={value} file={files[field.k]?.[0]} accept={field.accept} validate={validate16x9}
              onFile={(file) => setFiles((current) => ({ ...current, [field.k]: [file] }))}
              onRemove={() => { setFiles((current) => ({ ...current, [field.k]: [] })); setValue(field, ""); }} />
          </div>;
        } else if (field.t === "file" || field.t === "files") {
          control = <input type="file" accept={field.accept} multiple={field.t === "files"} onChange={(event) => setFiles((current) => ({ ...current, [field.k]: [...event.target.files] }))} className={input} />;
        } else {
          control = <input type={field.t === "num" ? "number" : field.t === "color" ? "color" : "text"} value={value || ""} onChange={(event) => setValue(field, event.target.value)} className={field.t === "color" ? "h-10 w-20" : input} />;
        }
        return <label key={field.k} className="block space-y-1"><span className="text-sm font-semibold">{field.l}{field.req ? " *" : ""}</span>{control}</label>;
      })}
      {error && <p role="alert" className="break-words text-sm text-rose-500">{error}{errorHref && <> · <a href={errorHref} className="font-semibold underline">Open playlist</a></>}</p>}
      <div className="flex gap-2">
        <button disabled={busy} className={primary}>{busy ? <span className="inline-flex items-center gap-2"><Spinner label="Saving" size={16} />Saving...</span> : "Save"}</button>
        <button type="button" onClick={onCancel} className="rounded-lg border border-border px-4 py-2 font-semibold">Cancel</button>
      </div>
    </form>
  );
}
