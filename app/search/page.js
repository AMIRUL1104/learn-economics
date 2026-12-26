import { subjectIdsOf } from "@/lib/years.mjs";
import { search, subjects, teachers } from "@/lib/data";
import { Empty } from "@/components/Cards";
import PaginatedGrid from "@/components/PaginatedGrid";
import Filters from "@/components/Filters";

export default async function SearchPage({ searchParams: f }) {
  const q = (f.q || "").trim();
  const [subs, teach, r] = await Promise.all([subjects(), teachers(), search(q, f)]);
  const groups = [
    { label: "Subject", opts: subs.map((s) => ({ key: "subject", v: s.slug, l: s.name })) },
    { label: "Language", opts: ["বাংলা", "English"].map((v) => ({ key: "lang", v, l: v === "বাংলা" ? "Bengali" : v })) },
    { label: "Teacher", opts: teach.map((t) => ({ key: "teacher", v: t.id, l: t.name })) },
    { label: "Includes", opts: [{ key: "notes", v: "1", l: "📄 Notes" }, { key: "info", v: "1", l: "🖼 Infographics" }] },
  ];
  const none = !r.subjects.length && !r.playlists.length && !r.classes.length;
  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">{q ? `Results for "${q}"` : "All Classes"}</h1>
      <Filters base="/search" params={f} groups={groups} />
      {none && <Empty>No results found. Try another search term or filter.</Empty>}
      {r.subjects.length > 0 && <section className="mb-8"><h2 className="mb-3 text-xl font-bold">Subjects</h2><PaginatedGrid kind="subjects" items={r.subjects.map((s) => ({ ...s, playlistCount: r.playlists.filter((p) => subjectIdsOf(p).includes(s.id)).length }))} /></section>}
      {r.playlists.length > 0 && <section className="mb-8"><h2 className="mb-3 text-xl font-bold">Playlists</h2><PaginatedGrid kind="playlists" items={r.playlists} /></section>}
      {r.classes.length > 0 && <section><h2 className="mb-3 text-xl font-bold">Classes</h2><PaginatedGrid kind="classes" items={r.classes} /></section>}
    </div>
  );
}
