import { Router } from "express";
import { getDb } from "../lib/db.js";

const r = Router();
r.get("/", async (_req, res) => {
  const db = await getDb();
  const [donors, banks, agg, fund, open] = await Promise.all([
    db.collection("users").countDocuments({ role: "donor" }),
    db.collection("blood_banks").countDocuments(),
    db.collection("users").aggregate([{ $group: { _id: null, n: { $sum: "$donations" } } }]).toArray(),
    db.collection("payments").aggregate([{ $match: { status: "verified" } }, { $group: { _id: null, t: { $sum: "$amount" } } }]).toArray(),
    db.collection("requests").countDocuments({ status: "open" }),
  ]);
  res.json({ donors, banks, donations: agg[0]?.n || 0, fundRaised: fund[0]?.t || 0, openRequests: open });
});
export default r;
