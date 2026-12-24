import { CATALOG } from "./subject-catalog.mjs";

export const YEARS = ["All", "Honours 1st Year", "Honours 2nd Year", "Honours 3rd Year", "Honours 4th Year", "Masters"];
const clean = (value) => String(value || "").replace(/\s+/g, " ").trim();
const key = (value) => clean(value).toLowerCase().replace(/&/g, "and").replace(/economists\b/g, "economist").replace(/[^a-z0-9\u0980-\u09ff]/g, "");
const base = (value) => key(clean(value).replace(/[\s-]+(?:i{1,3}|iv|[1-4])$/i, ""));
const slugify = (value) => clean(value).toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const codes = (value) => clean(value).match(/\d{6}/g) || [];

export function normalizeYear(value) {
  const text = key(value);
  return YEARS.find((item) => key(item) === text) || (/^(masters?|mss)$/.test(text) ? "Masters" : "");
}

// Pure planning: decides what to create, update and flag. It never plans a delete and never touches images.
export function planSubjectSeed(existing, catalog = CATALOG, { createConflicts = false } = {}) {
  const plan = { create: [], update: [], review: [] };
  const flag = (reason, subjects, entry) => plan.review.push({
    reason, catalog: entry?.name || "", records: subjects.map((s) => ({ id: String(s._id), name: s.name || "", academicYear: s.academicYear || "", code: s.code || "" })),
  });
  const changes = new Map();
  const change = (subject, field, value) => {
    if (value === undefined || value === (subject[field] ?? "")) return;
    const id = String(subject._id);
    if (!changes.has(id)) changes.set(id, { id, _id: subject._id, name: clean(subject.name), set: {}, before: {} });
    changes.get(id).set[field] = value;
    changes.get(id).before[field] = subject[field] ?? "";
  };
  const slugs = new Set(existing.map((s) => s.slug).filter(Boolean));
  const freeSlug = (name, code) => {
    const first = slugify(name);
    const slug = [first, `${first}-${codes(code)[0] || "2"}`].find((item) => item && !slugs.has(item));
    if (slug) slugs.add(slug);
    return slug;
  };
  const claimed = new Set();

  for (const [index, entry] of catalog.entries()) {
    const names = new Set([entry.name, ...entry.name.split(" / ")].map(key));
    const byCode = existing.filter((s) => codes(s.code).some((code) => codes(entry.code).includes(code)));
    const byName = existing.filter((s) => names.has(key(s.name)) || key(s.slug) === key(entry.name));
    const matches = [...new Set([...byCode, ...byName])];
    matches.forEach((s) => claimed.add(s));
    if (entry.note) flag(`Check the catalog entry: ${entry.note}`, matches, entry);

    if (matches.length > 1) { flag("Duplicate records for one course. Nothing changed; merge by hand.", matches, entry); continue; }
    if (!matches.length) {
      const near = existing.filter((s) => base(s.name) && base(s.name) === key(s.name) && base(s.name) === base(entry.name)
        && ["", "All", entry.academicYear].includes(normalizeYear(s.academicYear)));
      if (near.length && !createConflicts) { near.forEach((s) => claimed.add(s)); flag("Similar subject already exists, so this course was not created.", near, entry); continue; }
      const slug = freeSlug(entry.name, entry.code);
      if (!slug) { flag("No free slug, so this course was not created.", [], entry); continue; }
      plan.create.push({
        name: entry.name, nameBn: "", slug, code: entry.code, academicYear: entry.academicYear,
        icon: "📘", color: "#4c5bff", description: "", syllabusNotes: "", order: index + 1,
      });
      continue;
    }

    const [subject] = matches;
    const coded = byCode.includes(subject);
    const year = normalizeYear(subject.academicYear);
    if (coded && clean(subject.name) && !names.has(key(subject.name))) flag("Same course code but a different name. Name kept.", matches, entry);
    else if (!clean(subject.name) || key(subject.name) === key(entry.name)) change(subject, "name", entry.name);
    if (!subject.code && entry.code) change(subject, "code", entry.code);
    else if (subject.code && entry.code && !coded) flag("Name matches but the course code differs. Code and year kept.", matches, entry);
    if (coded || !year || year === "All") change(subject, "academicYear", entry.academicYear);
    else if (year !== entry.academicYear) flag(`Academic year is ${year}, catalog says ${entry.academicYear}. Year kept.`, matches, entry);
  }

  // Safe clean-up of every record, in the catalog or not.
  for (const subject of existing) {
    const pending = changes.get(String(subject._id))?.set || {};
    if (!clean(subject.name) && !pending.name) flag("Blank name with no catalog match.", [subject]);
    else if (!pending.name && subject.name !== clean(subject.name)) change(subject, "name", clean(subject.name));
    const year = normalizeYear(subject.academicYear);
    if (!pending.academicYear && year) change(subject, "academicYear", year);
    if (!/^[a-z0-9-]+$/.test(subject.slug || "")) {
      const slug = freeSlug(subject.slug || pending.name || subject.name, subject.code);
      if (slug) change(subject, "slug", slug);
      else flag("Slug could not be repaired.", [subject]);
    }
    if (!claimed.has(subject)) flag("Not in the catalog. Kept as it is.", [subject]);
  }
  plan.update = [...changes.values()];
  return plan;
}

const summary = (subjects) => ({
  total: subjects.length,
  byYear: Object.fromEntries(YEARS.map((year) => [year, subjects.filter((s) => (s.academicYear || "All") === year).length])),
});

// `repo` is injected so tests never reach a database. Writes happen only when `apply` is true.
export async function runSeed(repo, { apply = false, createConflicts = false } = {}) {
  const existing = await repo.listSubjects();
  const plan = planSubjectSeed(existing, CATALOG, { createConflicts });
  const before = summary(existing);
  if (apply) {
    for (const item of plan.update) {
      await repo.updateSubject(item._id, item.set);
      if (item.set.name || item.set.academicYear) await repo.refreshPendingSnapshots(item.id, item.set);
    }
    for (const doc of plan.create) await repo.insertSubjectIfMissing(doc);
  }
  const after = apply ? summary(await repo.listSubjects()) : summary([
    ...existing.map((s) => ({ ...s, ...plan.update.find((item) => item.id === String(s._id))?.set })), ...plan.create,
  ]);
  return { applied: apply, before, after, ...plan };
}

export function parseSeedArgs(args, dbName) {
  const apply = args.includes("--apply");
  if (apply && !args.includes(`--confirm=${dbName}`)) {
    throw new Error(`Refusing to write. Re-run with: --apply --confirm=${dbName}`);
  }
  return { apply, createConflicts: args.includes("--create-conflicts") };
}
