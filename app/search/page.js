import Link from "next/link";
import { subjects, teachers, search } from "@/lib/data";
import { Empty, PlaylistCard } from "@/components/Cards";
import PaginatedGrid from "@/components/PaginatedGrid";
import Row from "@/components/Row";
import SearchFilterBar from "@/components/SearchFilterBar";

export default async function SearchPage({ searchParams: f }) {
  const q = (f.q || "").trim();
  const type = f.type || "";
  const [subs, teach, r] = await Promise.all([subjects(), teachers(), search(q, f)]);
  const found = !q && type === "subjects" ? subs : r.subjects;
  const show = (name, list) => (!type || type === name) && list.length > 0;
  const none = !show("subjects", found) && !show("playlists", r.playlists) && !show("classes", r.classes);
  const heading = "mb-3 text-lg font-bold";
  return (
    <div>
      <h1 className="sr-only">{q ? `Results for "${q}"` : "All Classes"}</h1>
      <SearchFilterBar subjects={subs.map((s) => [s.slug, s.name])} teachers={teach.map((t) => [t.id, t.name])} />
      {none && <Empty>No results found. Try another search term or filter.</Empty>}
      {show("subjects", found) && <section className="mb-6"><h2 className={heading}>Subjects</h2>
        <ul className="flex gap-3 overflow-x-auto pb-2">{found.map((s) => (
          <li key={s.id} className="shrink-0"><Link href={`/subject/${s.slug}`} className="flex min-h-14 items-center gap-3 rounded-xl border border-border bg-surface py-1.5 pl-1.5 pr-4 text-sm font-semibold hover:border-accent">
            {s.imageUrl ? <img src={s.imageUrl} alt="" className="h-11 w-11 rounded-lg object-cover" /> : <span className="grid h-11 w-11 place-items-center rounded-lg text-xl" style={{ background: s.color || "#4c5bff" }}>{s.icon || "📚"}</span>}
            {s.name}
          </Link></li>
        ))}</ul>
      </section>}
      {show("playlists", r.playlists) && <section className="mb-6"><h2 className={heading}>Playlists</h2>
        {type === "playlists" ? <PaginatedGrid kind="playlists" items={r.playlists} />
          : <Row>{r.playlists.map((p) => <div key={p.id} className="w-[70vw] max-w-72 shrink-0 snap-start sm:w-64"><PlaylistCard p={p} /></div>)}</Row>}
      </section>}
      {show("classes", r.classes) && <section><h2 className={heading}>Classes</h2><PaginatedGrid kind="classes" items={r.classes} /></section>}
    </div>
  );
}
