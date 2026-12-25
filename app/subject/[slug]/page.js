import Link from "next/link";
import { notFound } from "next/navigation";
import { subjectBySlug, subjectClassesPage, subjectPlaylistContext } from "@/lib/data";
import { Empty } from "@/components/Cards";
import PaginatedGrid from "@/components/PaginatedGrid";
import SubjectClassesResults from "@/components/SubjectClassesResults";
import SubjectFilterBar from "@/components/SubjectFilterBar";

const views = new Set(["classes", "playlists", "notes", "infographics"]);

export default async function SubjectPage({ params, searchParams }) {
  const subject = await subjectBySlug(params.slug);
  if (!subject) notFound();

  const context = await subjectPlaylistContext(subject, searchParams?.view === "playlists");
  const requestedView = typeof searchParams?.view === "string" ? searchParams.view : "classes";
  const view = views.has(requestedView) ? requestedView : "classes";
  const requestedTeacher = typeof searchParams?.teacher === "string" ? searchParams.teacher : "";
  const requestedLanguage = typeof searchParams?.lang === "string" ? searchParams.lang : "";
  const teacher = context.teachers.some((item) => item.id === requestedTeacher) ? requestedTeacher : "";
  const languages = [...new Set(context.playlists.map((playlist) => playlist.lang).filter(Boolean))]
    .map((value) => ({ value, label: ["বাংলা", "Bangla", "Bengali"].includes(value) ? "Bangla" : value === "English" ? "English" : "Other" }));
  const lang = languages.some((item) => item.value === requestedLanguage) ? requestedLanguage : "";
  const teachers = context.teachers.filter((item) => context.playlists.some((playlist) => playlist.teacherId === item.id));

  let playlistItems = [];
  let classPage = { items: [], total: 0 };
  if (view === "playlists") {
    playlistItems = context.playlistCards.filter((playlist) =>
      (!teacher || playlist.teacherId === teacher) && (!lang || playlist.lang === lang)
    );
  } else {
    classPage = await subjectClassesPage({
      subject,
      playlists: context.playlists,
      teachers: context.teachers,
      teacherId: teacher,
      lang,
      view,
      limit: 24,
    });
  }

  return (
    <div>
      <Link href="/subjects" className="mb-3 inline-flex rounded-lg border border-border bg-surface px-4 py-2 text-sm font-semibold hover:border-accent">← Back to Subjects</Link>
      <div className="mb-4 rounded-2xl p-4 text-white [text-shadow:0_1px_3px_rgb(0_0_0/0.35)] md:mb-6 md:p-6" style={{ background: `linear-gradient(135deg, ${subject.color}, ${subject.color}99)` }}>
        <h1 className="text-2xl font-bold md:text-3xl">{subject.icon} {subject.name}</h1>
        {subject.description && <p className="mt-2 max-w-2xl whitespace-pre-line">{subject.description}</p>}
      </div>
      <SubjectFilterBar view={view} teacher={teacher} lang={lang} teachers={teachers} languages={languages} />
      {view === "playlists" ? (
        playlistItems.length
          ? <PaginatedGrid kind="playlists" items={playlistItems} />
          : <Empty>No playlists are available for this subject and filter.</Empty>
      ) : (
        <SubjectClassesResults
          key={`${view}:${teacher}:${lang}`}
          subjectSlug={subject.slug}
          view={view}
          teacher={teacher}
          lang={lang}
          initialItems={classPage.items}
          initialTotal={classPage.total}
        />
      )}
    </div>
  );
}
