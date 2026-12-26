import { LEGACY_MASTERS, matchesYear, subjectIdsOf, YEARS } from "./years.mjs";
// Picks the Home page subjects. Pure, so it runs on the server and in tests.
export const HOME_MIN = 6;
export const HOME_MAX = 8;

const YEAR_ORDER = YEARS;
const isMasters = (year) => year.startsWith("Masters");
const FAMILIES = [/micro/i, /macro/i, /mathemat/i, /statistic/i, /econometric/i];
const familiesOf = (s) => FAMILIES.filter((pattern) => pattern.test(s.name || ""));
const yearOf = (s) => (YEAR_ORDER.includes(s.academicYear) || s.academicYear === LEGACY_MASTERS ? s.academicYear : "All");
const isYear = (s, year) => yearOf(s) !== "All" && matchesYear([yearOf(s)], year);
const position = (s) => YEAR_ORDER.indexOf(yearOf(s) === LEGACY_MASTERS ? "Masters Preliminary" : yearOf(s));

// Only subjects with at least one video, each with its video total. Most videos first.
export function videoBacked(subjects, playlists) {
  const videos = new Map();
  for (const p of playlists) for (const id of subjectIdsOf(p)) videos.set(id, (videos.get(id) || 0) + (p.count || 0));
  return subjects.map((s) => ({ ...s, videos: videos.get(s.id) || 0 })).filter((s) => s.videos > 0).sort((a, b) => b.videos - a.videos);
}

export function pickHomeSubjects(subjects, playlists, year = "All") {
  const eligible = videoBacked(subjects, playlists);
  const target = YEAR_ORDER.indexOf(year);
  if (target < 0) return eligible.slice(0, HOME_MAX);

  const picked = [...eligible.filter((s) => isYear(s, year)), ...eligible.filter((s) => yearOf(s) === "All")].slice(0, HOME_MAX);
  if (picked.length >= HOME_MIN) return picked;

  // Families of the preferred year's syllabus, including subjects that have no videos yet.
  const wanted = new Set(subjects.filter((s) => isYear(s, year)).flatMap(familiesOf));
  const related = (s) => familiesOf(s).some((family) => wanted.has(family));
  // Nearest year first; on a tie, the lower year. Masters is the advanced level, so it goes last for Honours.
  const distance = (s) => (!isMasters(year) && isMasters(yearOf(s)) ? YEAR_ORDER.length : Math.abs(position(s) - target));
  const nearest = (a, b) => distance(a) - distance(b) || position(a) - position(b) || b.videos - a.videos;
  const rest = eligible.filter((s) => !picked.includes(s));
  const backfill = [...rest.filter(related).sort(nearest), ...rest.filter((s) => !related(s)).sort(nearest)];
  return [...picked, ...backfill.slice(0, Math.max(0, HOME_MIN - picked.length))];
}

// What the client needs: each year's ids, plus small card objects for those ids only.
export function homeSubjectData(subjects, playlists, years) {
  const byYear = {}, cards = {};
  for (const year of years) {
    byYear[year] = pickHomeSubjects(subjects, playlists, year).map(({ id, name, slug, icon, color, imageUrl, academicYear, videos }) => {
      cards[id] = { id, name, slug, icon: icon || "", color: color || "", imageUrl: imageUrl || "", academicYear: academicYear || "All", videos };
      return id;
    });
  }
  return { byYear, cards };
}
