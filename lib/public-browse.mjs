import { cardYears, LEGACY_MASTERS, matchesYear, subjectIdsOf, YEARS } from "./years.mjs";
// Pure helpers for public browsing: channel pagination, channel filters and the home feed mix.
export const CHANNELS_PER_PAGE = 28;

export function paginate(rows, page = 1, limit = CHANNELS_PER_PAGE) {
  const size = Math.min(30, Math.max(1, Math.floor(Number(limit)) || CHANNELS_PER_PAGE));
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(pages, Math.max(1, Math.floor(Number(page)) || 1));
  return { items: rows.slice((current - 1) * size, current * size), page: current, pages, limit: size, total: rows.length };
}

// Channels with no published video are dropped, so they are not counted either.
export function visibleChannels(channels, playlists) {
  const counts = new Map();
  for (const p of playlists) if (p.channel && p.count > 0) counts.set(p.channel.id, (counts.get(p.channel.id) || 0) + 1);
  return channels.filter((ch) => counts.has(ch.id)).map((ch) => ({ ...ch, playlists: counts.get(ch.id) }));
}

const inYear = (academicYear, year) => matchesYear([academicYear], year);

// Subject options follow the chosen year; a subject marked "All" belongs to every year.
export function filterByYearSubject(playlists, subjects, { year = "", subject = "" } = {}) {
  const options = subjects.filter((s) => inYear(s.academicYear || "All", year))
    .map((s) => ({ id: s.id, name: s.name })).sort((a, b) => String(a.name).localeCompare(String(b.name), ["en", "bn"], { numeric: true }));
  const selected = options.some((s) => s.id === subject) ? subject : "";
  const rows = playlists.filter((p) => matchesYear(cardYears(p), year) && (!selected || subjectIdsOf(p).includes(selected)));
  return { options, year, subject: selected, playlists: rows };
}

export const SUBJECT_YEARS = [...YEARS, LEGACY_MASTERS, "All"];

// Within a year, subjects with classes come first and "Coming Soon" ones follow. Order is otherwise kept.
export function groupSubjects(subjects) {
  const yearOf = (s) => (SUBJECT_YEARS.includes(s.academicYear) ? s.academicYear : "All");
  return SUBJECT_YEARS.map((year) => ({
    year,
    label: year === "All" ? "General" : year,
    subjects: subjects.filter((s) => yearOf(s) === year).sort((a, b) => Number(!a.playlistCount) - Number(!b.playlistCount)),
  })).filter((group) => group.subjects.length);
}

export const sourceKey = (item) => item.channel?.id || item.teacherId || item.playlistId;

// `items` arrive newest first. Each source gives one video per turn, rotating through its playlists
// in lecture order. The same source repeats only when no other source has videos left.
export function interleaveFeed(items, year = "All") {
  const sources = new Map();
  for (const item of items) {
    const key = sourceKey(item);
    if (!sources.has(key)) sources.set(key, { preferred: year !== "All" && matchesYear(cardYears(item).filter((y) => y !== "All"), year) && cardYears(item).some((y) => y !== "All"), lists: new Map(), queue: [] });
    const { lists } = sources.get(key);
    if (!lists.has(item.playlistId)) lists.set(item.playlistId, []);
    lists.get(item.playlistId).push(item);
  }
  const order = [...sources.values()].sort((a, b) => Number(b.preferred) - Number(a.preferred));
  for (const source of order) {
    const lists = [...source.lists.values()].map((list) => list.sort((a, b) => (a.order || 0) - (b.order || 0)));
    for (let i = 0; lists.some((list) => i < list.length); i++) for (const list of lists) if (list[i]) source.queue.push(list[i]);
    source.next = 0;
  }
  const left = (s) => s.queue.length - s.next;
  const out = [];
  let previous = null, turn = 0;
  while (out.length < items.length) {
    const remaining = items.length - out.length;
    // A source holding over half of what is left must take every other slot, or it bunches up at the end.
    let pick = order.find((s) => s !== previous && left(s) * 2 > remaining);
    for (let i = 0; !pick && i < order.length; i++) {
      const s = order[(turn + i) % order.length];
      if (left(s) && s !== previous) { pick = s; turn = (turn + i + 1) % order.length; }
    }
    pick ||= order.find((s) => left(s));
    out.push(pick.queue[pick.next++]);
    previous = pick;
  }
  return out;
}
