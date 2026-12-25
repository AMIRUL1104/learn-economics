"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ClassCard, Empty, Grid, PlaylistCard, SubjectCard, withDistinctSubjectIcons } from "@/components/Cards";
import Row from "@/components/Row";
import { CardSkeletons, HOME_SECTIONS, PageSkeleton } from "@/components/Skeleton";
import { STUDENT_PREFERENCES_KEY, STUDENT_YEARS } from "@/lib/preferences";

export function HomeClient({ subjects, playlists, classes, classTotal = 0 }) {
  // null until the saved preference is read, so unfiltered content is never painted first.
  const [year, setYear] = useState(null);
  const [subjectLimit, setSubjectLimit] = useState(25);
  const [playlistLimit, setPlaylistLimit] = useState(25);
  const [feed, setFeed] = useState(classes);
  const [feedTotal, setFeedTotal] = useState(classTotal);
  const [feedLoading, setFeedLoading] = useState(false);
  const [feedError, setFeedError] = useState("");
  const [loadingMore, setLoadingMore] = useState("");
  const loadBatch = (setLimit, current, total, key) => {
    if (loadingMore) return;
    setLoadingMore(key);
    setTimeout(() => { setLimit((value) => Math.min(value + 25, total)); setLoadingMore(""); }, 180);
  };
  useEffect(() => {
    const read = () => {
      try {
        const savedYear = JSON.parse(localStorage.getItem(STUDENT_PREFERENCES_KEY) || "{}").year;
        setYear(STUDENT_YEARS.includes(savedYear) ? savedYear : "All");
      }
      catch { setYear("All"); }
    };
    read();
    window.addEventListener("le:student-preferences", read);
    return () => window.removeEventListener("le:student-preferences", read);
  }, []);

  useEffect(() => {
    let ignore = false;
    if (year === null) return undefined;
    if (year === "All") {
      setFeed(classes);
      setFeedTotal(classTotal);
      setFeedLoading(false);
      setFeedError("");
      return () => { ignore = true; };
    }
    setFeed([]);
    setFeedTotal(0);
    setFeedLoading(true);
    setFeedError("");
    fetch(`/api/feed?offset=0&limit=24&year=${encodeURIComponent(year)}`)
      .then((r) => r.ok ? r.json() : Promise.reject(new Error("Could not load videos")))
      .then((d) => {
        if (!ignore) {
          setFeed(d.items || []);
          setFeedTotal(d.total || 0);
        }
      })
      .catch((error) => { if (!ignore) setFeedError(error.message); })
      .finally(() => { if (!ignore) setFeedLoading(false); });
    return () => { ignore = true; };
  }, [year, classes, classTotal]);

  async function loadMoreVideos() {
    if (feedLoading || feed.length >= feedTotal) return;
    setFeedLoading(true);
    setFeedError("");
    try {
      const r = await fetch(`/api/feed?offset=${feed.length}&limit=24&year=${encodeURIComponent(year)}`);
      if (!r.ok) throw new Error("Could not load more videos");
      const d = await r.json();
      setFeed((current) => {
        const seen = new Set(current.map((item) => item.id));
        return [...current, ...(d.items || []).filter((item) => !seen.has(item.id))];
      });
      setFeedTotal(d.total || 0);
    } catch (error) {
      setFeedError(error.message);
    } finally {
      setFeedLoading(false);
    }
  }

  if (year === null) return <PageSkeleton sections={HOME_SECTIONS} />;

  const matchingSubjects = year === "All"
    ? subjects
    : subjects.filter((s) => !s.academicYear || s.academicYear === "All" || s.academicYear === year);
  const visibleSubjects = matchingSubjects.length ? matchingSubjects : subjects;
  const subjectIds = new Set(visibleSubjects.map((s) => s.id));
  const visiblePlaylists = playlists.filter((p) => subjectIds.has(p.subjectId));
  const orderedSubjects = year === "All" ? visibleSubjects : [...visibleSubjects].sort((a, b) => Number(b.academicYear === year) - Number(a.academicYear === year));
  const orderedPlaylists = year === "All" ? visiblePlaylists : [...visiblePlaylists].sort((a, b) =>
    Number(b.subject?.academicYear === year) - Number(a.subject?.academicYear === year));
  const cardSubjects = withDistinctSubjectIcons(orderedSubjects);
  const playlistCounts = new Map();
  for (const playlist of playlists) {
    playlistCounts.set(playlist.subjectId, (playlistCounts.get(playlist.subjectId) || 0) + 1);
  }

  return (
    <div className="space-y-10">
      <section id="subjects" className="scroll-mt-20">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h1 className="text-xl font-bold">Subjects</h1>
          <Link href="/subjects" className="text-sm font-semibold text-accent hover:underline">See All</Link>
        </div>
        {orderedSubjects.length ? (
          <>
            <Grid kind="subjects">
              {cardSubjects.slice(0, subjectLimit).map((subject, index) => (
                <SubjectCard
                  key={subject.id}
                  s={subject}
                  index={index}
                  n={playlistCounts.get(subject.id) || 0}
                  priority={index === 0}
                />
              ))}
            </Grid>
            <div className="mt-5 text-center">
              {cardSubjects.length > subjectLimit ? (
                <>
                  <p className="mb-2 text-sm text-muted">Showing {subjectLimit} of {cardSubjects.length} subjects</p>
                  <button
                    onClick={() => loadBatch(setSubjectLimit, subjectLimit, cardSubjects.length, "subjects")}
                    disabled={!!loadingMore}
                    className="rounded-lg border border-border bg-surface px-5 py-2 font-semibold disabled:opacity-60"
                  >
                    {loadingMore === "subjects" ? "Loading..." : "Load More"}
                  </button>
                </>
              ) : <p className="text-sm font-semibold text-muted">All subjects loaded</p>}
            </div>
          </>
        ) : <Empty>No subjects yet. Check back soon.</Empty>}
      </section>
      <section>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold">Playlists</h2>
          <Link href="/playlists" className="text-sm font-semibold text-accent hover:underline">See All</Link>
        </div>
        {orderedPlaylists.length
          ? <><Row>{orderedPlaylists.slice(0, playlistLimit).map((p, index) => <div key={p.id} className="w-[60vw] max-w-64 shrink-0 snap-start sm:w-60"><PlaylistCard p={p} priority={index === 0} /></div>)}</Row><div className="mt-5 text-center">{orderedPlaylists.length > playlistLimit ? <><p className="mb-2 text-sm text-muted">Showing {playlistLimit} of {orderedPlaylists.length} playlists</p><button onClick={() => loadBatch(setPlaylistLimit, playlistLimit, orderedPlaylists.length, "playlists")} disabled={!!loadingMore} className="rounded-lg border border-border bg-surface px-5 py-2 font-semibold disabled:opacity-60">{loadingMore === "playlists" ? "Loading..." : "Load More"}</button></> : <p className="text-sm font-semibold text-muted">All playlists loaded</p>}</div></>
          : <Empty>No playlists available yet.</Empty>}
      </section>
      <section>
        <h2 className="mb-4 text-xl font-bold">Classes For You</h2>
        {feedError && <p role="alert" className="mb-3 text-sm text-rose-500">{feedError}</p>}
        {feed.length ? (
          <>
            <Grid kind="classes">{feed.map((c) => <ClassCard key={c.id} c={c} />)}</Grid>
            <div className="mt-5 text-center">
              <p className="mb-2 text-sm text-muted">Showing {feed.length} of {feedTotal} videos</p>
              {feed.length < feedTotal
                ? <button onClick={loadMoreVideos} disabled={feedLoading} className="rounded-lg border border-border bg-surface px-5 py-2 font-semibold disabled:opacity-60">{feedLoading ? "Loading..." : "Load More"}</button>
                : <p className="text-sm font-semibold text-muted">All videos loaded</p>}
            </div>
          </>
        ) : feedLoading ? <CardSkeletons /> : <Empty>No classes available yet.</Empty>}
      </section>
    </div>
  );
}
