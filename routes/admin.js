import { Router } from "express";
import { getDb, oid } from "../lib/db.js";
import { requireAuth, requireRole, publicUser } from "../middleware/auth.js";

const r = Router();
r.use(requireAuth, requireRole("admin"));

r.get("/overview", async (_req, res) => {
  const db = await getDb();
  const [users, donors, pendingPayments, openRequests, campaigns] = await Promise.all([
    db.collection("users").countDocuments(),
    db.collection("users").countDocuments({ role: "donor" }),
    db.collection("payments").countDocuments({ status: "pending" }),
    db.collection("requests").countDocuments({ status: "open" }),
    db.collection("campaigns").countDocuments(),
  ]);
  res.json({ users, donors, pendingPayments, openRequests, campaigns });
});

r.get("/users", async (req, res) => {
  const db = await getDb();
  const list = await db.collection("users").find({}).sort({ createdAt: -1 }).limit(200).toArray();
  res.json({ users: list.map(publicUser) });
});

r.patch("/users/:id", async (req, res) => {
  const id = oid(req.params.id);
  if (!id) return res.status(400).json({ error: "Bad id" });
  const set = {};
  if (["donor", "user", "org", "admin"].includes(req.body?.role)) set.role = req.body.role;
  if (typeof req.body?.verified === "boolean") set.verified = req.body.verified;
  const db = await getDb();
  await db.collection("users").updateOne({ _id: id }, { $set: set });
  res.json({ ok: true });
});

// Record a real donation: +1 donation, +50 Honey Points
r.post("/users/:id/donation", async (req, res) => {
  const id = oid(req.params.id);
  const db = await getDb();
  const u = id && (await db.collection("users").findOne({ _id: id, role: "donor" }));
  if (!u) return res.status(404).json({ error: "Donor not found" });
  await db.collection("users").updateOne({ _id: id }, { $inc: { donations: 1, honeyPoints: 50 }, $set: { lastDonation: new Date() } });
  res.json({ ok: true });
});

r.delete("/users/:id", async (req, res) => {
  const id = oid(req.params.id);
  if (!id || String(id) === String(req.user._id)) return res.status(400).json({ error: "You cannot delete this account" });
  await (await getDb()).collection("users").deleteOne({ _id: id });
  res.json({ ok: true });
});

r.get("/payments", async (req, res) => {
  const f = req.query.status ? { status: String(req.query.status) } : {};
  const db = await getDb();
  res.json({ payments: await db.collection("payments").find(f).sort({ createdAt: -1 }).limit(200).toArray() });
});

r.patch("/payments/:id", async (req, res) => {
  const id = oid(req.params.id);
  const status = req.body?.status;
  if (!id || !["verified", "rejected", "pending"].includes(status)) return res.status(400).json({ error: "Bad request" });
  const db = await getDb();
  await db.collection("payments").updateOne({ _id: id }, { $set: { status, reviewedAt: new Date(), reviewedBy: req.user._id } });
  res.json({ ok: true });
});

export default r;
