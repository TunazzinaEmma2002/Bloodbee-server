import { Router } from "express";
import { getDb } from "../lib/db.js";
import { requireAuth } from "../middleware/auth.js";

const r = Router();

r.get("/info", (_req, res) =>
  res.json({
    bkash: process.env.BKASH_NUMBER || "01XXXXXXXXX",
    nagad: process.env.NAGAD_NUMBER || "01XXXXXXXXX",
  })
);

r.get("/mine", requireAuth, async (req, res) => {
  const db = await getDb();
  res.json({ payments: await db.collection("payments").find({ userId: req.user._id }).sort({ createdAt: -1 }).toArray() });
});

// Manual Send Money flow: donor sends money to our bKash/Nagad number, then submits the TrxID. Admin verifies.
r.post("/", requireAuth, async (req, res) => {
  const b = req.body || {};
  const amount = Number(b.amount);
  const method = b.method;
  const trxId = String(b.trxId || "").trim().toUpperCase();
  if (!["bkash", "nagad"].includes(method)) return res.status(400).json({ error: "Choose bKash or Nagad" });
  if (!(amount >= 10 && amount <= 100000)) return res.status(400).json({ error: "Amount must be between 10 and 100000 BDT" });
  if (!/^01[3-9]\d{8}$/.test(b.senderNumber || "")) return res.status(400).json({ error: "Your sending number must be 11 digits" });
  if (!/^[A-Z0-9]{8,14}$/.test(trxId)) return res.status(400).json({ error: "Enter the Transaction ID (TrxID) from the SMS" });
  const doc = {
    userId: req.user._id, userName: req.user.name, amount, method, senderNumber: b.senderNumber, trxId,
    purpose: ["fund", "campaign", "emergency"].includes(b.purpose) ? b.purpose : "fund",
    message: String(b.message || "").slice(0, 200), status: "pending", createdAt: new Date(),
  };
  const db = await getDb();
  try {
    const { insertedId } = await db.collection("payments").insertOne(doc);
    res.status(201).json({ payment: { ...doc, _id: insertedId } });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ error: "This TrxID was already submitted" });
    throw e;
  }
});

export default r;
