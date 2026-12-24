// Preview:  npm run seed:subjects
// Write:    npm run seed:subjects -- --apply --confirm=<database name>
import { writeFileSync } from "node:fs";
import { MongoClient } from "mongodb";
import { parseSeedArgs, runSeed } from "../lib/subject-seed.mjs";

for (const file of [".env.local", ".env"]) {
  try { process.loadEnvFile(file); } catch {}
}

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || "learn_economics";
let client;
try {
  const options = parseSeedArgs(process.argv.slice(2), dbName);
  if (!uri) throw new Error("MONGODB_URI is missing. Add it to .env.local.");
  client = await new MongoClient(uri).connect();
  const db = client.db(dbName);
  const subjects = db.collection("subjects");
  const report = await runSeed({
    listSubjects: () => subjects.find({}).toArray(),
    updateSubject: (_id, set) => subjects.updateOne({ _id }, { $set: set }),
    insertSubjectIfMissing: (doc) => subjects.updateOne(
      doc.code ? { code: doc.code } : { name: doc.name },
      { $setOnInsert: { ...doc, createdAt: new Date() } },
      { upsert: true },
    ),
    refreshPendingSnapshots: (id, set) => db.collection("stagingPlaylists").updateMany(
      { status: "pending", "subjectSnapshot.id": id },
      { $set: Object.fromEntries(["name", "academicYear"].filter((k) => set[k]).map((k) => [`subjectSnapshot.${k}`, set[k]])) },
    ),
  }, options);

  console.log(`Database: ${dbName} | mode: ${report.applied ? "APPLIED" : "DRY RUN (nothing written)"}`);
  console.table({ before: { total: report.before.total, ...report.before.byYear }, after: { total: report.after.total, ...report.after.byYear } });
  console.log(`\nCreate (${report.create.length})`);
  for (const doc of report.create) console.log(`  + ${doc.academicYear} | ${doc.code || "no code"} | ${doc.name}`);
  console.log(`\nUpdate (${report.update.length})`);
  for (const item of report.update) console.log(`  ~ ${item.id} ${JSON.stringify(item.before)} -> ${JSON.stringify(item.set)}`);
  console.log(`\nManual review (${report.review.length})`);
  for (const item of report.review) console.log(`  ! ${item.reason} ${item.catalog} ${JSON.stringify(item.records)}`);
  writeFileSync("subject-seed-report.json", JSON.stringify(report, null, 2));
  console.log("\nFull report: subject-seed-report.json");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await client?.close();
}
