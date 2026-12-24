// Deterministic pre-grouping. Anything ambiguous is left for AI or the admin.
const nfc = (value) => String(value || "").normalize("NFC");
const digits = (value) => String(value).replace(/[০-৯]/g, (d) => "০১২৩৪৫৬৭৮৯".indexOf(d));
const WORD = "অধ্যায়".normalize("NFC");
const AFTER = new RegExp(`(?<![\\p{L}])(?:chapter|chap|ch|${WORD})\\s*[-.:#]?\\s*([0-9০-৯]{1,2})(?![0-9০-৯])`, "giu");
const BEFORE = new RegExp(`([0-9০-৯]{1,2})\\s*(?:ম|য়|র্থ|ষ্ঠ|st|nd|rd|th)?\\s*(?:${WORD}|chapter)`.normalize("NFC"), "giu");

export function chapterCue(text) {
  const value = nfc(text);
  let found = [...value.matchAll(AFTER)];
  if (!found.length) found = [...value.matchAll(BEFORE)];
  const numbers = new Set(found.map((match) => Number(digits(match[1]))));
  return numbers.size === 1 ? [...numbers][0] : null;
}

// A title cue decides. A description never assigns on its own; it can only contradict.
export function ruleGroups(videos) {
  const assigned = new Map(), rest = [], numbers = new Set();
  for (const video of videos) {
    const title = chapterCue(video.title), description = chapterCue(video.description);
    if (title === null || (description !== null && description !== title)) rest.push(video);
    else { assigned.set(video.ytId, title); numbers.add(title); }
  }
  const chapters = [...numbers].sort((a, b) => a - b).map((n, i) => ({ key: `c${i + 1}`, title: `Chapter ${n}`, number: n }));
  const keys = new Map(chapters.map((chapter) => [chapter.number, chapter.key]));
  return {
    chapters: chapters.map(({ key, title }) => ({ key, title })),
    assigned: new Map([...assigned].map(([id, n]) => [id, keys.get(n)])),
    rest,
  };
}

const tokens = (value) => ` ${nfc(value).toLowerCase().replace(/&/g, " and ").split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean).join(" ")} `;
const base = (name) => tokens(name).replace(/ (i{1,3}|iv|[1-4]) $/, " ");

// Returns a subject id only when exactly one subject clearly matches.
export function matchSubject(playlist, subjects) {
  const text = digits(playlist.title);
  const coded = subjects.filter((s) => (String(s.code || "").match(/\d{6}/g) || []).some((code) => new RegExp(`(?<!\\d)${code}(?!\\d)`).test(text)));
  if (coded.length) return coded.length === 1 ? String(coded[0]._id) : "";
  const title = tokens(playlist.title);
  const hits = subjects.flatMap((s) => [s.name, s.nameBn].filter(Boolean)
    .filter((name) => title.includes(tokens(name))).map((name) => ({ s, name })));
  if (!hits.length) return "";
  const longest = Math.max(...hits.map((hit) => tokens(hit.name).length));
  const best = [...new Set(hits.filter((hit) => tokens(hit.name).length === longest).map((hit) => hit.s))];
  if (best.length !== 1) return "";
  const matched = hits.find((hit) => hit.s === best[0]).name;
  // "Microeconomics" alone cannot choose between levels I and II.
  if (base(matched) === tokens(matched) && subjects.some((s) => s !== best[0] && base(s.name) === tokens(matched))) return "";
  return String(best[0]._id);
}
