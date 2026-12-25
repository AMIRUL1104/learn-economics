import { playlistsMeta, homepageFeed, subjects } from "@/lib/data";
import { HomeClient } from "@/components/HomeClient";
import { homeSubjectData } from "@/lib/home-subjects.mjs";
import { STUDENT_YEARS } from "@/lib/preferences";

export default async function Home() {
  const [subs, { list }, initialFeed] = await Promise.all([subjects(), playlistsMeta(), homepageFeed({ offset: 0, limit: 24 })]);
  const homeSubjects = homeSubjectData(subs, list, STUDENT_YEARS);
  const subjectYears = subs.map(({ id, academicYear }) => ({ id, academicYear }));
  return <HomeClient homeSubjects={homeSubjects} subjectYears={subjectYears} playlists={list} classes={initialFeed.items} classTotal={initialFeed.total} />;
}
