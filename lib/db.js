import { MongoClient, ObjectId } from "mongodb";
export async function db() {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is missing. Check .env.local and restart the server.");
  const c = await (global._mongo || (global._mongo = new MongoClient(process.env.MONGODB_URI).connect()));
  return c.db(process.env.MONGODB_DB || "learn_economics");
}
export const col = async (n) => (await db()).collection(n);
export const oid = (s) => { try { return new ObjectId(String(s)); } catch { return null; } };
