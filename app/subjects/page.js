import { subjectIdsOf } from "@/lib/years.mjs";
import { subjects, playlistsMeta } from "@/lib/data";
import { groupSubjects } from "@/lib/public-browse.mjs";
import { Empty, Grid, SubjectCard, withDistinctSubjectIcons } from "@/components/Cards";

export default async function SubjectsPage() {
  const [list, { list: playlists }] = await Promise.all([subjects(), playlistsMeta()]);
  const groups = groupSubjects(withDistinctSubjectIcons(list).map((s) => ({ ...s, playlistCount: playlists.filter((p) => subjectIdsOf(p).includes(s.id)).length })));
  return (
    <section>
      <h1 className="mb-5 text-2xl font-bold">Subjects</h1>
      {!list.length && <Empty>No subjects available yet.</Empty>}
      <div className="space-y-8">
        {groups.map((group, g) => (
          <section key={group.year} aria-label={group.label}>
            <h2 className="mb-3 text-lg font-bold">{group.label}</h2>
            <Grid kind="subjects">{group.subjects.map((s, i) => <SubjectCard key={s.id} s={s} n={s.playlistCount} priority={g === 0 && i === 0} />)}</Grid>
          </section>
        ))}
      </div>
    </section>
  );
}
