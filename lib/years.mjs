// The one list of academic years, plus the lightweight tag rules (playlist and chapter level).
export const YEARS = ["Honours 1st Year", "Honours 2nd Year", "Honours 3rd Year", "Honours 4th Year", "Masters Preliminary", "Masters Final"];
// Saved before Masters was split in two. It is shown under both, and never written by new tagging.
export const LEGACY_MASTERS = "Masters";
export const SUBJECT_YEAR_OPTIONS = ["All", ...YEARS, LEGACY_MASTERS];
const SHORT = { "Honours 1st Year": "1st", "Honours 2nd Year": "2nd", "Honours 3rd Year": "3rd", "Honours 4th Year": "4th", "Masters Preliminary": "MA Prelim", "Masters Final": "MA Final", Masters: "Masters" };

export function normalizeYear(value) {
  const text = String(value || "").trim().toLowerCase();
  if (/^(honours )?final year$/.test(text)) return "Honours 4th Year";
  return YEARS.find((year) => year.toLowerCase() === text) || "";
}

const expand = (years) => years.flatMap((y) => (y === LEGACY_MASTERS ? [LEGACY_MASTERS, "Masters Preliminary", "Masters Final"] : [y]));

export function matchesYear(years, year) {
  if (!year || year === "All" || !years?.length || years.includes("All")) return true;
  const wanted = expand([year]);
  return expand(years).some((y) => wanted.includes(y));
}

const unique = (list) => [...new Set(list.filter(Boolean).map(String))];
export const subjectIdsOf = (doc) => unique([doc?.subjectId, ...(doc?.relatedSubjectIds || [])]);

// Stored shape: primary subjectId, optional relatedSubjectIds and years.
export function cleanTags(input = {}) {
  const subjectId = String(input.subjectId || "");
  const years = unique((input.years || []).map(normalizeYear));
  return {
    subjectId,
    relatedSubjectIds: subjectId ? unique(input.relatedSubjectIds || []).filter((id) => id !== subjectId) : [],
    years: YEARS.filter((y) => years.includes(y)),
  };
}

// Explicit years win; empty means "follow the primary subject".
export const yearsOf = (doc, subject) => (doc?.years?.length ? doc.years : [subject?.academicYear || "All"]);
// For public cards, with a fallback for objects built before tags existed.
export const cardYears = (card) => card.years || [card.subject?.academicYear || "All"];
export const yearLabel = (years) => (years || []).filter((y) => y !== "All").map((y) => SHORT[y] || y).join(" · ");
