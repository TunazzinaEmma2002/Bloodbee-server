import { Router } from "express";
import { getDb, oid } from "../lib/db.js";
import { requireAuth, optionalAuth } from "../middleware/auth.js";
import { ageOf, ageOk, AGE_MSG } from "../lib/age.js";

const r = Router();
const GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const shape = (d, viewer) => {
  const isOwner = viewer && (String(d.userId) === String(viewer._id) || viewer.role === "admin");
  return {
    _id: d._id, patientName: d.patientName, bloodGroup: d.bloodGroup, hospital: d.hospital, district: d.district,
    units: d.units, note: d.note, urgent: d.urgent, status: d.status, createdAt: d.createdAt,
    responderCount: (d.responders || []).length,
    responded: viewer ? (d.responders || []).some((x) => String(x.userId) === String(viewer._id)) : false,
    responders: isOwner ? d.responders || [] : undefined,
    contactPhone: isOwner || viewer ? d.contactPhone : undefined,
    mine: !!isOwner,
  };
};

r.get("/", optionalAuth, async (req, res) => {
  const { bloodGroup, district } = req.query;
  const limit = Math.min(parseInt(req.query.limit) || 30, 60);
  const f = { status: req.query.status || "open" };
  if (bloodGroup && bloodGroup !== "all") f.bloodGroup = String(bloodGroup);
  if (district && district !== "all") f.district = String(district);
  if (req.query.urgent === "1") f.urgent = true;
  const db = await getDb();
  const list = await db.collection("requests").find(f).sort({ urgent: -1, createdAt: -1 }).limit(limit).toArray();
  res.json({ requests: list.map((d) => shape(d, req.user)) });
});

r.get("/mine", requireAuth, async (req, res) => {
  const db = await getDb();
  const list = await db.collection("requests").find({ userId: req.user._id }).sort({ createdAt: -1 }).toArray();
  res.json({ requests: list.map((d) => shape(d, req.user)) });
});

r.post("/", requireAuth, async (req, res) => {
  const b = req.body || {};
  if (!b.patientName?.trim() || !b.hospital?.trim() || !b.district) return res.status(400).json({ error: "Patient name, hospital and district are required" });
  if (!GROUPS.includes(b.bloodGroup)) return res.status(400).json({ error: "Select the blood group needed" });
  if (!/^01[3-9]\d{8}$/.test(b.contactPhone || "")) return res.status(400).json({ error: "Contact phone must be 11 digits" });
  const doc = {
    userId: req.user._id, patientName: b.patientName.trim(), bloodGroup: b.bloodGroup, hospital: b.hospital.trim(),
    district: b.district, units: Math.min(Math.max(parseInt(b.units) || 1, 1), 10), contactPhone: b.contactPhone,
    note: String(b.note || "").slice(0, 300), urgent: !!b.urgent, status: "open", responders: [], createdAt: new Date(),
  };
  const { insertedId } = await db_insert(doc);
  res.status(201).json({ request: shape({ ...doc, _id: insertedId }, req.user) });
});
async function db_insert(doc) { return (await getDb()).collection("requests").insertOne(doc); }

r.post("/:id/respond", requireAuth, async (req, res) => {
  const id = oid(req.params.id);
  if (!id) return res.status(400).json({ error: "Bad request id" });
   if (req.user.role !== "donor") return res.status(403).json({ error: "Only donors can respond. Register as a donor first." });
  const age = ageOf(req.user.dob);
  if (age === null) return res.status(400).json({ error: "Please add your date of birth in your dashboard first." });
  if (!ageOk(age)) return res.status(403).json({ error: AGE_MSG });
  const db = await getDb();
  const doc = await db.collection("requests").findOne({ _id: id, status: "open" });
  if (!doc) return res.status(404).json({ error: "This request is closed" });
  if ((doc.responders || []).some((x) => String(x.userId) === String(req.user._id))) return res.status(409).json({ error: "You already said you are available" });
  await db.collection("requests").updateOne({ _id: id }, { $push: { responders: { userId: req.user._id, name: req.user.name, phone: req.user.phone, bloodGroup: req.user.bloodGroup, at: new Date() } } });
  res.json({ ok: true });
});

r.patch("/:id/close", requireAuth, async (req, res) => {
  const id = oid(req.params.id);
  const db = await getDb();
  const doc = id && (await db.collection("requests").findOne({ _id: id }));
  if (!doc) return res.status(404).json({ error: "Request not found" });
  if (String(doc.userId) !== String(req.user._id) && req.user.role !== "admin") return res.status(403).json({ error: "Not your request" });
  await db.collection("requests").updateOne({ _id: id }, { $set: { status: "closed" } });
  res.json({ ok: true });
});

export default r;
