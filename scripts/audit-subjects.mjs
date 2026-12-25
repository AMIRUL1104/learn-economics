// Dry run:  npm run audit:subjects
// Apply:    npm run audit:subjects -- --apply --confirm=<database name> [--overrides=subject-overrides.json]
import { readFileSync, writeFileSync } from "node:fs";
import { MongoClient } from "mongodb";
import { parseSeedArgs } from "../lib/subject-seed.mjs";
import { auditSubjects } from "../lib/subject-audit.mjs";

for (const file of [".env.local", ".env"]) {
  try { process.loadEnvFile(file); } catch {}
}

const dbName = process.env.MONGODB_DB || "learn_economics";
let client;
try {
  const args = process.argv.slice(2);
  const { apply } = parseSeedArgs(args, dbName);
  const file = args.find((a) => a.startsWith("--overrides="))?.slice(12);
  const overrides = file ? JSON.parse(readFileSync(file, "utf8")) : {};
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is missing. Add it to .env.local.");
  client = await new MongoClient(process.env.MONGODB_URI).connect();
  const subjects = client.db(dbName).collection("subjects");
  const report = auditSubjects(await subjects.find({}).toArray(), overrides);

  console.log(`Database: ${dbName} | mode: ${apply ? "APPLY" : "DRY RUN (nothing written to the database)"}`);
  console.table(report.summary);
  for (const row of report.rows) console.log(`- ${row.name || row.id}: ${row.issues.join("; ")}${Object.keys(row.willSet).length ? ` -> ${JSON.stringify(row.willSet)}` : ""}`);
  // Written before any change, so `before` values survive as a record.
  const out = apply ? `subject-audit-applied-${Date.now()}.json` : "subject-audit-report.json";
  writeFileSync(out, JSON.stringify(report, null, 2));
  console.log(`\nReport: ${out}`);
  const manual = report.rows.filter((r) => r.manual.length);
  if (!apply && manual.length) {
    writeFileSync("subject-overrides.template.json", JSON.stringify(Object.fromEntries(manual.map((r) => [r.id, { _subject: r.name, ...Object.fromEntries(r.manual.map((f) => [f, ""])) }])), null, 2));
    console.log("Fill-in template: subject-overrides.template.json");
  }
  if (apply) {
    let updated = 0;
    for (const change of report.changes) updated += (await subjects.updateOne({ _id: change._id }, { $set: change.set })).modifiedCount;
    console.log(`Updated ${updated} of ${report.changes.length} subjects. The public site refreshes within 5 minutes.`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await client?.close();
}
