import { Router } from "express";
import bcrypt from "bcryptjs";
import { getDb } from "../lib/db.js";
import { requireAuth, signToken, publicUser } from "../middleware/auth.js";
import { ageOf, ageOk, AGE_MSG } from "../lib/age.js";

const r = Router();
const GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const GENDERS = ["male", "female", "prefer_not"];
const ROLE_LABEL = { donor: "donor", user: "user", org: "organization" };
const phoneOk = (p) => /^01[3-9]\d{8}$/.test(p);

r.post("/register", async (req, res) => {
  const { name, phone, email, password, bloodGroup, district, area, role, gender, dob } = req.body || {};
  if (!name?.trim() || !email?.trim() || !phone || !password) return res.status(400).json({ error: "Name, phone, email and password are required" });
  if (!phoneOk(phone)) return res.status(400).json({ error: "Phone must be 11 digits, like 01712345678" });
  if (password.length < 6) return res.status(400).json({ error: "Password must be at least 6 characters" });
  const kind = ["donor", "user", "org"].includes(role) ? role : "user";
  if (kind === "donor" && !GROUPS.includes(bloodGroup)) return res.status(400).json({ error: "Please select your blood group" });
  if (kind !== "org" && !GENDERS.includes(gender)) return res.status(400).json({ error: "Please select your gender" });
  if (kind === "donor") {
    if (!dob) return res.status(400).json({ error: "Please enter your date of birth" });
    if (!ageOk(ageOf(dob))) return res.status(400).json({ error: AGE_MSG });
  }
  const db = await getDb();
  try {
    const doc = {
      name: name.trim(), phone, email: email.trim().toLowerCase(),
      password: await bcrypt.hash(password, 10),
      role: kind, gender: kind === "org" ? "" : gender, dob: kind === "donor" ? dob : "",
      bloodGroup: bloodGroup || "", district: district || "", area: area || "",
      avatar: "", bio: "", available: true, verified: false,
      donations: 0, honeyPoints: 0, createdAt: new Date(),
    };
    const { insertedId } = await db.collection("users").insertOne(doc);
    const user = { ...doc, _id: insertedId };
    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  } catch (e) {
    // Email/phone is unique only inside the same account type
    if (e.code === 11000) return res.status(409).json({ error: `You already have a ${ROLE_LABEL[kind]} account with this email or phone. Please login instead.` });
    throw e;
  }
});

r.post("/login", async (req, res) => {
  const { identifier, password, role } = req.body || {};
  if (!identifier || !password) return res.status(400).json({ error: "Enter your phone/email and password" });
  const db = await getDb();
  const id = String(identifier).trim().toLowerCase();
  // One person can now have more than one account (for example User + Donor) with the same email/phone
  const accounts = await db.collection("users").find({ $or: [{ email: id }, { phone: id }] }).toArray();
  let matches = [];
  for (const a of accounts) if (await bcrypt.compare(password, a.password)) matches.push(a);
  if (role) matches = matches.filter((m) => m.role === role);
  if (!matches.length) return res.status(401).json({ error: "Wrong phone/email or password" });
  if (matches.length > 1) {
    return res.status(409).json({ error: "You have more than one account with these details. Choose which one to open.", roles: matches.map((m) => m.role) });
  }
  res.json({ token: signToken(matches[0]), user: publicUser(matches[0]) });
});

r.get("/me", requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

r.patch("/me", requireAuth, async (req, res) => {
  const b = req.body || {};
  const set = {};
  for (const k of ["name", "district", "area", "bio", "avatar"]) if (typeof b[k] === "string") set[k] = b[k].trim();
  if (b.bloodGroup !== undefined && (GROUPS.includes(b.bloodGroup) || b.bloodGroup === "")) set.bloodGroup = b.bloodGroup;
  if (GENDERS.includes(b.gender)) set.gender = b.gender;
  if (typeof b.available === "boolean") set.available = b.available;
  if (req.user.role === "donor" && typeof b.dob === "string" && b.dob !== "") {
    if (!ageOk(ageOf(b.dob))) return res.status(400).json({ error: AGE_MSG });
    set.dob = b.dob;
  }
  if (b.phone && b.phone !== req.user.phone) {
    if (!phoneOk(b.phone)) return res.status(400).json({ error: "Phone must be 11 digits" });
    set.phone = b.phone;
  }
  if (set.name === "") return res.status(400).json({ error: "Name cannot be empty" });
  const db = await getDb();
  try {
    await db.collection("users").updateOne({ _id: req.user._id }, { $set: set });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ error: "That phone is already used by another account of the same type" });
    throw e;
  }
  const user = await db.collection("users").findOne({ _id: req.user._id });
  res.json({ user: publicUser(user) });
});

export default r;