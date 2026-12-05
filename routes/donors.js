import { Router } from "express";
import { getDb, oid, esc } from "../lib/db.js";
import { requireAuth } from "../middleware/auth.js";
import { dobWindow } from "../lib/age.js";
const r = Router();
const SAFE = { password: 0, phone: 0, email: 0, dob: 0 };
r.get("/", async (req, res) => {
  const { q, bloodGroup, district, area, sort } = req.query;
  const limit = Math.min(parseInt(req.query.limit) || 24, 60);
  const filter = { role: "donor", available: { $ne: false } };
  if (bloodGroup && bloodGroup !== "all") filter.bloodGroup = String(bloodGroup);
  if (district && district !== "all") filter.district = String(district);
  if (area) filter.area = { $regex: esc(area), $options: "i" };
  if (q) filter.name = { $regex: esc(q), $options: "i" };
   // Only donors aged 18 or more and under 60 are shown (old accounts without a birth date stay visible until they add it)
  const w = dobWindow();
  filter.$or = [{ dob: { $exists: false } }, { dob: "" }, { dob: { $gt: w.min, $lte: w.max } }];
  const db = await getDb();
  const order = sort=== "points" ? { honeyPoints: -1 } : { verified: -1, donations: -1 };
  const donors = await db.collection("users").find(filter, { projection: SAFE }).sort(order).limit(limit).toArray();
  const ids = donors.map((d) => d._id);
  const comments = await db.collection("comments").find({ donorId: { $in: ids } }).sort({ createdAt: -1 }).toArray();
  const out = donors.map((d) => {
    const mine = comments.filter((c) => String(c.donorId) === String(d._id));
    const rated = mine.filter((c) => c.rating);
    return {
      ...d,
      rating: rated.length ? Math.round((rated.reduce((s, c) => s + c.rating, 0) / rated.length) * 10) / 10 : null,
      commentCount: mine.length,
      comments: mine.slice(0, 2).map((c) => ({ _id: c._id, by: c.byName, text: c.text })),
    };
  });
  res.json({ donors: out });
});

r.get("/:id/contact", requireAuth, async (req, res) => {
  const id = oid(req.params.id);
  if (!id) return res.status(400).json({ error: "Bad donor id" });
  const db = await getDb();
  const d = await db.collection("users").findOne({ _id: id, role: "donor" });
  if (!d) return res.status(404).json({ error: "Donor not found" });
  res.json({ phone: d.phone, name: d.name });
});

r.post("/:id/comments", requireAuth, async (req, res) => {
  const id = oid(req.params.id);
  const text = String(req.body?.text || "").trim().slice(0, 240);
  const rating = Number(req.body?.rating) || 0;
  if (!id) return res.status(400).json({ error: "Bad donor id" });
  if (!text) return res.status(400).json({ error: "Write a short thank-you note" });
  if (String(id) === String(req.user._id)) return res.status(400).json({ error: "You cannot review yourself" });
  const db = await getDb();
  const donor = await db.collection("users").findOne({ _id: id, role: "donor" });
  if (!donor) return res.status(404).json({ error: "Donor not found" });
  const doc = { donorId: id, by: req.user._id, byName: req.user.name, text, rating: rating >= 1 && rating <= 5 ? rating : 0, createdAt: new Date() };
  await db.collection("comments").insertOne(doc);
  res.status(201).json({ comment: { by: doc.byName, text: doc.text } });
});

export default r;
