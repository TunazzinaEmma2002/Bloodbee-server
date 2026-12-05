// Donor age rule: 18 years or more, and under 60 years.
export const MIN_AGE = 18;
export const MAX_AGE_EXCLUSIVE = 60;
export const AGE_MSG = "Donors must be 18 or older and under 60 years old.";

export function ageOf(dob, now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob || "")) return null;
  const [y, m, d] = dob.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null;
  let a = now.getUTCFullYear() - y;
  if (now.getUTCMonth() < m - 1 || (now.getUTCMonth() === m - 1 && now.getUTCDate() < d)) a--;
  return a;
}
export const ageOk = (a) => a !== null && a >= MIN_AGE && a < MAX_AGE_EXCLUSIVE;

// Birth-date window for MongoDB: dob > min (exclusive) and dob <= max
export function dobWindow(now = new Date()) {
  const iso = (dt) => dt.toISOString().slice(0, 10);
  const y = now.getUTCFullYear(), m = now.getUTCMonth(), d = now.getUTCDate();
  return { max: iso(new Date(Date.UTC(y - MIN_AGE, m, d))), min: iso(new Date(Date.UTC(y - MAX_AGE_EXCLUSIVE, m, d))) };
}