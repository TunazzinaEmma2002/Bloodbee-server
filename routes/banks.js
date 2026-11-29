import { Router } from "express";
import { getDb, oid } from "../lib/db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const r = Router();

r.get("/", async (req, res) => {
  const f = {};
  if (req.query.district && req.query.district !== "all") f.district = String(req.query.district);
  const db = await getDb();
  res.json({ banks: await db.collection("blood_banks").find(f).sort({ district: 1, name: 1 }).toArray() });
});

const clean = (b) => ({
  name: String(b.name || "").trim(), area: String(b.area || "").trim(), district: String(b.district || "").trim(),
  phone: String(b.phone || "").trim(), groups: Array.isArray(b.groups) ? b.groups.filter(Boolean) : String(b.groups || "").split(",").map((s) => s.trim()).filter(Boolean),
  note: String(b.note || "").trim(),
});

r.post("/", requireAuth, requireRole("admin"), async (req, res) => {
  const doc = clean(req.body || {});
  if (!doc.name || !doc.district) return res.status(400).json({ error: "Name and district are required" });
  const db = await getDb();
  const { insertedId } = await db.collection("blood_banks").insertOne({ ...doc, createdAt: new Date() });
  res.status(201).json({ bank: { ...doc, _id: insertedId } });
});

r.delete("/:id", requireAuth, requireRole("admin"), async (req, res) => {
  const id = oid(req.params.id);
  if (!id) return res.status(400).json({ error: "Bad id" });
  await (await getDb()).collection("blood_banks").deleteOne({ _id: id });
  res.json({ ok: true });
});

export default r;
