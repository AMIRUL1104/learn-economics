// Preview:  npm run seed:channels -- data/channels.seed.json
// Write:    npm run seed:channels -- data/channels.seed.json --apply --confirm=<database name>
import { readFileSync, writeFileSync } from "node:fs";
import { MongoClient, ObjectId } from "mongodb";
import { runChannelSeed, youtubeLookup } from "../lib/channels.mjs";
import { parseSeedArgs } from "../lib/subject-seed.mjs";

for (const file of [".env.local", ".env"]) {
  try { process.loadEnvFile(file); } catch {}
}

const { MONGODB_URI: uri, YOUTUBE_API_KEY: apiKey } = process.env;
const dbName = process.env.MONGODB_DB || "learn_economics";
let client;
try {
  const args = process.argv.slice(2);
  const { apply } = parseSeedArgs(args, dbName);
  const file = args.find((arg) => !arg.startsWith("--")) || "data/channels.seed.json";
  if (!uri) throw new Error("MONGODB_URI is missing. Add it to .env.local.");
  if (!apiKey) throw new Error("YOUTUBE_API_KEY is missing. Add it to .env.local.");
  const rows = JSON.parse(readFileSync(file, "utf8"));
  client = await new MongoClient(uri).connect();
  const db = client.db(dbName);
  const channels = db.collection("channels");
  const report = await runChannelSeed({
    channelIds: async () => (await channels.find({}, { projection: { channelId: 1 } }).toArray()).map((item) => item.channelId),
    teacherIds: async () => (await db.collection("teachers").find({}, { projection: { _id: 1 } }).toArray()).map((item) => String(item._id)).filter((id) => ObjectId.isValid(id)),
    ensureIndex: () => channels.createIndex({ channelId: 1 }, { unique: true }),
    insertIfMissing: async (doc) => (await channels.updateOne({ channelId: doc.channelId }, { $setOnInsert: doc }, { upsert: true })).upsertedCount,
  }, youtubeLookup(apiKey), rows, { apply });

  console.log(`Database: ${dbName} | mode: ${report.applied ? "APPLIED" : "DRY RUN (nothing written)"}`);
  console.table(report.counts);
  for (const item of report.results) console.log(`${item.row}. [${item.status}] ${item.input} - ${item.reason}`);
  if (report.applied) console.log(`Inserted: ${report.inserted}`);
  writeFileSync("channel-seed-report.json", JSON.stringify(report, null, 2));
  console.log("Full report: channel-seed-report.json");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await client?.close();
}
