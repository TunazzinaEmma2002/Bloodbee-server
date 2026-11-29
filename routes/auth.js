import { Router } from "express";
import bcrypt from "bcryptjs";
import { getDb } from "../lib/db.js";
import { requireAuth, signToken, publicUser } from "../middleware/auth.js";

const r = Router();
const GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const phoneOk = (p) => /^01[3-9]\d{8}$/.test(p);

r.post("/register", async (req, res) => {
  const { name, phone, email, password, bloodGroup, district, area, role } = req.body || {};
  if (!name?.trim() || !email?.trim() || !phone || !password) return res.status(400).json({ error: "Name, phone, email and password are required" });
  if (!phoneOk(phone)) return res.status(400).json({ error: "Phone must be 11 digits, like 01712345678" });
  if (password.length < 6) return res.status(400).json({ error: "Password must be at least 6 characters" });
  const kind = ["donor", "user", "org"].includes(role) ? role : "user";
  if (kind === "donor" && !GROUPS.includes(bloodGroup)) return res.status(400).json({ error: "Please select your blood group" });
  const db = await getDb();
  try {
    const doc = {
      name: name.trim(), phone, email: email.trim().toLowerCase(),
      password: await bcrypt.hash(password, 10),
      role: kind, bloodGroup: bloodGroup || "", district: district || "", area: area || "",
      avatar: "", bio: "", available: true, verified: false,
      donations: 0, honeyPoints: 0, createdAt: new Date(),
    };
    const { insertedId } = await db.collection("users").insertOne(doc);
    const user = { ...doc, _id: insertedId };
    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ error: "This email or phone is already registered" });
    throw e;
  }
});

r.post("/login", async (req, res) => {
  const { identifier, password } = req.body || {};
  if (!identifier || !password) return res.status(400).json({ error: "Enter your phone/email and password" });
  const db = await getDb();
  const id = String(identifier).trim().toLowerCase();
  const user = await db.collection("users").findOne({ $or: [{ email: id }, { phone: id }] });
  if (!user || !(await bcrypt.compare(password, user.password))) return res.status(401).json({ error: "Wrong phone/email or password" });
  res.json({ token: signToken(user), user: publicUser(user) });
});

r.get("/me", requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

r.patch("/me", requireAuth, async (req, res) => {
  const b = req.body || {};
  const set = {};
  for (const k of ["name", "district", "area", "bio", "avatar"]) if (typeof b[k] === "string") set[k] = b[k].trim();
  if (b.bloodGroup !== undefined && (GROUPS.includes(b.bloodGroup) || b.bloodGroup === "")) set.bloodGroup = b.bloodGroup;
  if (typeof b.available === "boolean") set.available = b.available;
  if (b.phone && b.phone !== req.user.phone) {
    if (!phoneOk(b.phone)) return res.status(400).json({ error: "Phone must be 11 digits" });
    set.phone = b.phone;
  }
  if (set.name === "") return res.status(400).json({ error: "Name cannot be empty" });
  const db = await getDb();
  try {
    await db.collection("users").updateOne({ _id: req.user._id }, { $set: set });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ error: "That phone is already used" });
    throw e;
  }
  const user = await db.collection("users").findOne({ _id: req.user._id });
  res.json({ user: publicUser(user) });
});

export default r;
