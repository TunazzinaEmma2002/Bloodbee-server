import jwt from "jsonwebtoken";
import { getDb, oid } from "../lib/db.js";

export function signToken(user) {
  return jwt.sign({ id: String(user._id) }, process.env.JWT_SECRET || "dev-secret", { expiresIn: "7d" });
}

async function load(req) {
  const h = req.headers.authorization || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : null;
  if (!token) return null;
  try {
    const { id } = jwt.verify(token, process.env.JWT_SECRET || "dev-secret");
    const db = await getDb();
    return await db.collection("users").findOne({ _id: oid(id) });
  } catch {
    return null;
  }
}

export async function optionalAuth(req, _res, next) {
  req.user = await load(req);
  next();
}

export async function requireAuth(req, res, next) {
  const user = await load(req);
  if (!user) return res.status(401).json({ error: "Please login first" });
  req.user = user;
  next();
}

export const requireRole = (...roles) => (req, res, next) =>
  roles.includes(req.user?.role) ? next() : res.status(403).json({ error: "You are not allowed to do this" });

export const publicUser = (u) => {
  if (!u) return null;
  const { password, ...rest } = u;
  return { ...rest, _id: String(u._id) };
};
