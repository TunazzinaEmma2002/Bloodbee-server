import { Router } from "express";
import { getDb, oid } from "../lib/db.js";
import { requireAuth, optionalAuth, requireRole } from "../middleware/auth.js";

const r = Router();
const shape = (c, v) => ({
  _id: c._id, title: c.title, organizer: c.organizer, district: c.district, date: c.date, time: c.time,
  venue: c.venue, banner: c.banner, description: c.description,
  attendeeCount: (c.attendees || []).length,
  joined: v ? (c.attendees || []).some((x) => String(x) === String(v._id)) : false,
  mine: v ? String(c.createdBy) === String(v._id) || v.role === "admin" : false,
});

r.get("/", optionalAuth, async (req, res) => {
  const db = await getDb();
  const list = await db.collection("campaigns").find({}).sort({ date: 1 }).toArray();
  res.json({ campaigns: list.map((c) => shape(c, req.user)) });
});

r.post("/", requireAuth, requireRole("admin", "org"), async (req, res) => {
  const b = req.body || {};
  if (!b.title?.trim() || !b.date || !b.district) return res.status(400).json({ error: "Title, date and district are required" });
  const doc = {
    title: b.title.trim(), organizer: (b.organizer || req.user.name).trim(), district: b.district, date: b.date,
    time: b.time || "", venue: b.venue || "", banner: b.banner || "", description: String(b.description || "").slice(0, 500),
    attendees: [], createdBy: req.user._id, createdAt: new Date(),
  };
  const db = await getDb();
  const { insertedId } = await db.collection("campaigns").insertOne(doc);
  res.status(201).json({ campaign: shape({ ...doc, _id: insertedId }, req.user) });
});

r.post("/:id/join", requireAuth, async (req, res) => {
  const id = oid(req.params.id);
  const db = await getDb();
  const c = id && (await db.collection("campaigns").findOne({ _id: id }));
  if (!c) return res.status(404).json({ error: "Campaign not found" });
  const joined = (c.attendees || []).some((x) => String(x) === String(req.user._id));
  await db.collection("campaigns").updateOne({ _id: id }, joined ? { $pull: { attendees: req.user._id } } : { $addToSet: { attendees: req.user._id } });
  res.json({ joined: !joined });
});

r.patch("/:id", requireAuth, async (req, res) => {
  const id = oid(req.params.id);
  const db = await getDb();
  const c = id && (await db.collection("campaigns").findOne({ _id: id }));
  if (!c) return res.status(404).json({ error: "Campaign not found" });
  if (String(c.createdBy) !== String(req.user._id) && req.user.role !== "admin") return res.status(403).json({ error: "Not allowed" });
  const url = String(req.body?.banner || "");
  if (!/^https:\/\//.test(url)) return res.status(400).json({ error: "Upload an image first" });
  await db.collection("campaigns").updateOne({ _id: id }, { $set: { banner: url } });
  res.json({ ok: true });
});
r.delete("/:id", requireAuth, async (req, res) => {
  const id = oid(req.params.id);
  const db = await getDb();
  const c = id && (await db.collection("campaigns").findOne({ _id: id }));
  if (!c) return res.status(404).json({ error: "Campaign not found" });
  if (String(c.createdBy) !== String(req.user._id) && req.user.role !== "admin") return res.status(403).json({ error: "Not allowed" });
  await db.collection("campaigns").deleteOne({ _id: id });
  res.json({ ok: true });
});

export default r;
