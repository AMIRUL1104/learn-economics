"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Image as ImageIcon, MoreVertical, Plus, UserRound } from "lucide-react";
import { ENT } from "@/lib/schema";
import AdminEntityForm from "./AdminEntityForm";

const primary = "rounded-lg bg-accent px-4 py-2 font-semibold text-white disabled:opacity-50";

export default function AdminEntityManager({ entity, initialItems, lookups = {} }) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [formItem, setFormItem] = useState(undefined);
  const [openActions, setOpenActions] = useState(null);
  const [teacherProfile, setTeacherProfile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [visibleLimit, setVisibleLimit] = useState(50);
  const isTeachers = entity === "teachers";

  async function reload() {
    const response = await fetch(`/api/admin/${entity}`);
    if (response.status === 401) {
      window.location.href = "/admin/login";
      return;
    }
    if (!response.ok) throw new Error(`Could not load ${ENT[entity].label.toLowerCase()}`);
    setItems(await response.json());
  }

  async function save(values) {
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/${entity}${formItem?.id ? `/${formItem.id}` : ""}`, {
        method: formItem?.id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save item");
      setFormItem(undefined);
      setMessage(result.warning || "Saved successfully.");
      await reload();
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function remove(id) {
    if (!confirm("Delete this item? Related playlists or classes may also be deleted.")) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/admin/${entity}/${id}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not delete item");
      setItems((current) => current.filter((item) => item.id !== id));
      setMessage(result.warning || "Deleted successfully.");
      router.refresh();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  const data = { ...lookups };
  const title = ENT[entity].label;
  const visibleItems = items.slice(0, visibleLimit);

  return (
    <section>
      <div className="mb-5 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{title}</h1>
        <button type="button" onClick={() => { setFormItem(null); setMessage(""); }} className={`${primary} inline-flex items-center gap-2`}><Plus size={18} />New {isTeachers ? "Teacher" : "Subject"}</button>
      </div>
      {message && <p role="status" className="mb-4 rounded-lg border border-border bg-surface px-4 py-3 text-sm">{message}</p>}
      {formItem !== undefined ? (
        <AdminEntityForm key={`${entity}-${formItem?.id || "new"}`} entity={entity} item={formItem} data={data} onSave={save} onCancel={() => setFormItem(undefined)} />
      ) : isTeachers ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
          {visibleItems.map((teacher) => (
            <article key={teacher.id} className="flex min-w-0 items-center gap-3 rounded-xl border border-border bg-surface p-3">
              {teacher.photoUrl ? <img src={teacher.photoUrl} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover" /> : <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-bg text-muted"><UserRound size={22} /></div>}
              <div className="min-w-0 flex-1">
                <h2 className="truncate font-semibold">{teacher.name || "Unnamed teacher"}</h2>
                {teacher.profileStatus === "placeholder" && <p className="mt-1 text-xs text-muted">Profile incomplete · {teacher.missingFields?.length || 0} fields missing</p>}
              </div>
              <div className="relative shrink-0">
                <button type="button" onClick={() => setOpenActions(openActions === teacher.id ? null : teacher.id)} aria-label={`Actions for ${teacher.name || "teacher"}`} className="grid h-8 w-8 place-items-center rounded-full hover:bg-bg"><MoreVertical size={18} /></button>
                {openActions === teacher.id && <div className="absolute right-0 top-9 z-20 w-40 rounded-lg border border-border bg-surface p-1 shadow-xl">
                  <button type="button" onClick={() => { setOpenActions(null); setTeacherProfile(teacher); }} className="block w-full rounded px-3 py-2 text-left text-sm hover:bg-bg">View Profile</button>
                  <button type="button" onClick={() => { setOpenActions(null); setFormItem(teacher); }} className="block w-full rounded px-3 py-2 text-left text-sm hover:bg-bg">Edit</button>
                  <button type="button" disabled={busy} onClick={() => { setOpenActions(null); remove(teacher.id); }} className="block w-full rounded px-3 py-2 text-left text-sm text-rose-500 hover:bg-bg">Delete</button>
                </div>}
              </div>
            </article>
          ))}
          {!items.length && <p className="col-span-full py-12 text-center text-muted">No teachers found.</p>}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
          {visibleItems.map((subject) => (
            <article key={subject.id} aria-label={subject.name} className="relative">
              <div className="aspect-video overflow-hidden rounded-xl border border-border bg-surface">
                {subject.imageUrl ? <img src={subject.imageUrl} alt={subject.name || "Subject"} loading="lazy" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-muted"><ImageIcon size={28} /></div>}
              </div>
              <div className="absolute right-2 top-2">
                <button type="button" onClick={() => setOpenActions(openActions === subject.id ? null : subject.id)} aria-label={`Actions for ${subject.name || "subject"}`} className="grid h-10 w-10 place-items-center rounded-full border border-white/30 bg-black/80 text-white shadow-lg backdrop-blur"><MoreVertical size={19} /></button>
                {openActions === subject.id && <div className="absolute right-0 top-11 z-20 w-36 rounded-lg border border-white/20 bg-black/95 p-1 text-white shadow-xl">
                  <button type="button" onClick={() => { setOpenActions(null); setFormItem(subject); }} className="block w-full rounded px-3 py-2 text-left text-sm hover:bg-white/15">Edit</button>
                  <button type="button" disabled={busy} onClick={() => { setOpenActions(null); remove(subject.id); }} className="block w-full rounded px-3 py-2 text-left text-sm text-rose-300 hover:bg-white/15">Delete</button>
                </div>}
              </div>
              <h2 className="mt-2 font-semibold">{subject.name}</h2>
            </article>
          ))}
          {!items.length && <p className="col-span-full py-12 text-center text-muted">Nothing added yet.</p>}
        </div>
      )}
      {formItem === undefined && items.length > visibleLimit && <div className="mt-5 text-center"><p className="mb-2 text-sm text-muted">Showing {visibleLimit} of {items.length} {title.toLowerCase()}</p><button type="button" onClick={() => setVisibleLimit((value) => value + 50)} className="rounded-lg border border-border px-4 py-2 text-sm font-semibold">Load More</button></div>}
      {teacherProfile && <div className="fixed inset-0 z-[60] grid place-items-center bg-black/60 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setTeacherProfile(null); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="teacher-profile-title" className="max-h-[85vh] w-full max-w-xl overflow-auto rounded-xl border border-border bg-surface p-5">
          <div className="flex items-center justify-between gap-3"><h2 id="teacher-profile-title" className="text-xl font-bold">Teacher Profile</h2><button type="button" onClick={() => setTeacherProfile(null)} aria-label="Close teacher profile" className="grid h-9 w-9 place-items-center rounded-full hover:bg-bg">×</button></div>
          <div className="mt-5 flex items-center gap-4">{teacherProfile.photoUrl ? <img src={teacherProfile.photoUrl} alt={teacherProfile.name || "Teacher"} className="h-20 w-20 rounded-full object-cover" /> : <div className="grid h-20 w-20 place-items-center rounded-full bg-bg text-muted"><UserRound size={32} /></div>}<h3 className="text-2xl font-bold">{teacherProfile.name || "Unnamed teacher"}</h3></div>
          <dl className="mt-5 space-y-4"><div><dt className="text-sm font-semibold text-muted">Bio</dt><dd className="mt-1 whitespace-pre-wrap">{teacherProfile.bio || "No bio provided."}</dd></div><div><dt className="text-sm font-semibold text-muted">YouTube Channel</dt><dd className="mt-1 break-all">{teacherProfile.channelUrl ? <a href={teacherProfile.channelUrl} target="_blank" rel="noopener noreferrer" className="text-accent underline">{teacherProfile.channelUrl}</a> : "No channel provided."}</dd></div>{teacherProfile.missingFields?.length > 0 && <div><dt className="text-sm font-semibold text-muted">Profile checklist</dt><dd className="mt-1">Missing: {teacherProfile.missingFields.join(", ")}</dd></div>}{teacherProfile.channelId && <div><dt className="text-sm font-semibold text-muted">YouTube Channel ID</dt><dd className="mt-1 break-all">{teacherProfile.channelId}</dd></div>}</dl>
        </section>
      </div>}
    </section>
  );
}
