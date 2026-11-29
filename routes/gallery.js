import { Router } from "express";
import { getDb, oid } from "../lib/db.js";
import { requireAuth } from "../middleware/auth.js";

const r = Router();

r.get("/", async (_req, res) => {
  const db = await getDb();
  const items = await db.collection("gallery").find({}).sort({ createdAt: -1 }).limit(60).toArray();
  res.json({ items });
});

r.post("/", requireAuth, async (req, res) => {
  const url = String(req.body?.url || "");
  if (!/^https:\/\//.test(url)) return res.status(400).json({ error: "Upload an image first" });
  const doc = { url, caption: String(req.body?.caption || "").slice(0, 120), by: req.user._id, byName: req.user.name, createdAt: new Date() };
  const db = await getDb();
  const { insertedId } = await db.collection("gallery").insertOne(doc);
  res.status(201).json({ item: { ...doc, _id: insertedId } });
});

r.delete("/:id", requireAuth, async (req, res) => {
  const id = oid(req.params.id);
  const db = await getDb();
  const it = id && (await db.collection("gallery").findOne({ _id: id }));
  if (!it) return res.status(404).json({ error: "Photo not found" });
  if (String(it.by) !== String(req.user._id) && req.user.role !== "admin") return res.status(403).json({ error: "Not your photo" });
  await db.collection("gallery").deleteOne({ _id: id });
  res.json({ ok: true });
});

export default r;
