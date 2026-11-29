import { MongoClient, ObjectId } from "mongodb";
import dns from "node:dns";

// Some ISPs in Bangladesh block Mongo Atlas SRV lookups. Use public DNS locally.
if (!process.env.VERCEL) {
  try { dns.setServers(["8.8.8.8", "1.1.1.1"]); } catch {}
}

let clientPromise;
let indexed = false;

export async function getDb() {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is missing");
  if (!clientPromise) {
    clientPromise = new MongoClient(process.env.MONGODB_URI).connect();
  }
  const client = await clientPromise;
  const db = client.db(process.env.DB_NAME || "bloodbee");
  if (!indexed) {
    indexed = true;
    await db.collection("users").createIndex({ email: 1 }, { unique: true });
    await db.collection("users").createIndex({ phone: 1 }, { unique: true });
    await db.collection("payments").createIndex({ method: 1, trxId: 1 }, { unique: true });
  }
  return db;
}

export function oid(id) {
  return ObjectId.isValid(id) ? new ObjectId(id) : null;
}

export const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export { ObjectId };
