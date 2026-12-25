import { CATALOG } from "./subject-catalog.mjs";
import { BN_NAMES } from "./subject-names-bn.mjs";

const clean = (v) => String(v || "").normalize("NFC").replace(/\s+/g, " ").trim();
const key = (v) => clean(v).toLowerCase().replace(/&/g, "and").replace(/economists\b/g, "economist").replace(/[^a-z0-9\u0980-\u09ff]/g, "");
export const validCode = (v) => /^\d{6}(\/\d{6})?$/.test(clean(v));
export const validNameBn = (v) => /[\u0985-\u09b9]/.test(clean(v)) && !/[A-Za-z]{3,}/.test(clean(v));

// Pure planning. Empty fields are filled from the catalog. Existing values change only through `overrides`.
export function auditSubjects(subjects, overrides = {}) {
  const codeUse = new Map(), nameUse = new Map();
  const match = (s) => CATALOG.filter((e) => [e.name, ...e.name.split(" / ")].some((n) => key(n) === key(s.name)));
  for (const s of subjects) {
    if (clean(s.code)) codeUse.set(clean(s.code), (codeUse.get(clean(s.code)) || 0) + 1);
    for (const e of match(s)) nameUse.set(e.name, (nameUse.get(e.name) || 0) + 1);
  }
  const rows = [], changes = [];
  for (const s of subjects) {
    const id = String(s._id);
    const issues = [];
    if (!clean(s.name)) issues.push("missing English name");
    if (!clean(s.nameBn)) issues.push("missing Bangla name");
    else if (!validNameBn(s.nameBn)) issues.push("invalid Bangla name");
    if (!clean(s.code)) issues.push("missing course code");
    else if (!validCode(s.code)) issues.push("invalid course code");
    else if (codeUse.get(clean(s.code)) > 1) issues.push("duplicate course code");

    const set = {};
    const found = match(s);
    const entry = found.length === 1 && nameUse.get(found[0].name) === 1 ? found[0] : null;
    const codeConflict = entry?.code && clean(s.code) && !entry.code.split("/").includes(clean(s.code)) && entry.code !== clean(s.code);
    if (codeConflict) issues.push(`code differs from catalog (${entry.code}); not auto-filled`);
    else if (entry) {
      if (!clean(s.nameBn) && BN_NAMES[entry.name]) set.nameBn = BN_NAMES[entry.name];
      if (!clean(s.code) && entry.code && !codeUse.has(entry.code)) set.code = entry.code;
      if (entry.note && Object.keys(set).length) issues.push(`check before applying: ${entry.note}`);
    }
    for (const [field, valid] of [["nameBn", validNameBn], ["code", validCode]]) {
      const value = clean(overrides[id]?.[field]);
      if (!value) continue;
      if (!valid(value)) issues.push(`override ${field} "${value}" is invalid; ignored`);
      else if (value !== s[field]) set[field] = value;
    }
    if (!issues.length && !Object.keys(set).length) continue;
    const before = Object.fromEntries(Object.keys(set).map((f) => [f, s[f] ?? ""]));
    if (Object.keys(set).length) changes.push({ id, _id: s._id, name: clean(s.name), before, set });
    const unresolved = [["nameBn", validNameBn], ["code", validCode]].filter(([f, valid]) => !valid(set[f] ?? s[f])).map(([f]) => f);
    rows.push({ id, name: clean(s.name), nameBn: s.nameBn || "", code: s.code || "", issues, willSet: set, manual: unresolved });
  }
  const count = (text) => rows.filter((r) => r.issues.some((i) => i.startsWith(text))).length;
  return {
    summary: { total: subjects.length, missingNameBn: count("missing Bangla"), missingCode: count("missing course"), invalid: count("invalid") + count("duplicate"), willUpdate: changes.length, needManual: rows.filter((r) => r.manual.length).length },
    rows,
    changes,
  };
}
