// Report only:  npm run backfill:playlists
// Fill IDs:     npm run backfill:playlists -- --apply --confirm=<database name>
import { writeFileSync } from "node:fs";
import { MongoClient } from "mongodb";
import { runBackfill } from "../lib/playlist-dedup.mjs";
import { parseSeedArgs } from "../lib/subject-seed.mjs";

for (const file of [".env.local", ".env"]) {
  try { process.loadEnvFile(file); } catch {}
}

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || "learn_economics";
let client;
try {
  const { apply } = parseSeedArgs(process.argv.slice(2), dbName);
  if (!uri) throw new Error("MONGODB_URI is missing. Add it to .env.local.");
  client = await new MongoClient(uri).connect();
  const db = client.db(dbName);
  const playlists = db.collection("playlists");
  const report = await runBackfill({
    listPlaylists: () => playlists.find({}).toArray(),
    videoCounts: async () => new Map((await db.collection("classes")
      .aggregate([{ $group: { _id: "$playlistId", count: { $sum: 1 } } }]).toArray()).map((item) => [String(item._id), item.count])),
    setListId: (_id, ytListId) => playlists.updateOne({ _id }, { $set: { ytListId } }),
  }, { apply });

  console.log(`Database: ${dbName} | mode: ${report.applied ? "APPLIED" : "DRY RUN (nothing written)"}`);
  console.log(`IDs ${report.applied ? "filled" : "to fill"}: ${report.set.length}`);
  console.log(`Unreadable URLs: ${report.invalid.length}`);
  for (const item of report.invalid) console.log(`  ? ${item.id} "${item.title}" ${item.url}`);
  console.log(`Duplicate YouTube playlists: ${report.duplicates.length}`);
  for (const group of report.duplicates) {
    console.log(`  ${group.ytListId}`);
    for (const item of group.playlists) console.log(`    - ${item.id} "${item.title}" (${item.videos} videos, ${item.status})`);
  }
  writeFileSync("playlist-backfill-report.json", JSON.stringify(report, null, 2));
  console.log("Full report: playlist-backfill-report.json");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await client?.close();
}
