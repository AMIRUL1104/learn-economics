"use client";
import { cardYears, matchesYear, subjectIdsOf } from "@/lib/years.mjs";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ClassCard, Empty, Grid, PlaylistCard, SubjectCard, withDistinctSubjectIcons } from "@/components/Cards";
import Row from "@/components/Row";
import { CardSkeletons, HOME_SECTIONS, PageSkeleton } from "@/components/Skeleton";
import { STUDENT_PREFERENCES_KEY, STUDENT_YEARS } from "@/lib/preferences";

export function HomeClient({ homeSubjects, subjectYears, playlists, classes, classTotal = 0 }) {
  // null until the saved preference is read, so unfiltered content is never painted first.
  const [year, setYear] = useState(null);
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

  // Playlists still follow every subject of the year, not only the few shown above them.
  const matching = year === "All"
    ? subjectYears
    : subjectYears.filter((s) => matchesYear([s.academicYear || "All"], year));
  const subjectIds = new Set((matching.length ? matching : subjectYears).map((s) => s.id));
  const visiblePlaylists = playlists.filter((p) => (p.years?.length ? matchesYear(p.years, year) : subjectIdsOf(p).some((id) => subjectIds.has(id))));
  const orderedPlaylists = year === "All" ? visiblePlaylists : [...visiblePlaylists].sort((a, b) =>
    Number(cardYears(b).includes(year)) - Number(cardYears(a).includes(year)));
  const cardSubjects = withDistinctSubjectIcons(homeSubjects.byYear[year].map((id) => homeSubjects.cards[id]));

  return (
    <div className="space-y-10">
      <section id="subjects" className="scroll-mt-20">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h1 className="text-xl font-bold">Subjects</h1>
          <Link href="/subjects" className="text-sm font-semibold text-accent hover:underline">See All</Link>
        </div>
        {cardSubjects.length ? (
          <Row>
            {cardSubjects.map((subject, index) => (
              <div key={subject.id} className="w-[42vw] max-w-52 shrink-0 snap-start sm:w-44 xl:w-48">
                <SubjectCard s={subject} index={index} n={subject.videos} priority={index === 0} compact />
              </div>
            ))}
            <Link href="/subjects" className="grid min-h-24 w-28 shrink-0 snap-start place-items-center rounded-2xl border border-border bg-surface text-sm font-semibold hover:border-accent">See All</Link>
          </Row>
        ) : <Empty>No subjects with classes yet. Check back soon.</Empty>}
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
