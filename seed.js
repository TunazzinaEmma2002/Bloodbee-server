import "dotenv/config";
import bcrypt from "bcryptjs";
import { getDb } from "./lib/db.js";

const db = await getDb();
for (const c of ["users", "requests", "campaigns", "blood_banks", "comments", "gallery", "payments"]) await db.collection(c).deleteMany({});

const password = await bcrypt.hash("BloodBee123", 10);
const base = { password, avatar: "", bio: "", available: true, createdAt: new Date() };
const users = [
  { name: "BloodBee Admin", email: "admin@bloodbee.bd", phone: "01700000000", role: "admin", bloodGroup: "O+", district: "Dhaka", area: "Dhanmondi", verified: true, donations: 0, honeyPoints: 0 },
  { name: "Rahim Khan", email: "rahim@bloodbee.bd", phone: "01711111111", role: "donor", bloodGroup: "O+", district: "Dhaka", area: "Mirpur", verified: true, donations: 8, honeyPoints: 240 },
  { name: "Dr. Ayesha Rahman", email: "ayesha@bloodbee.bd", phone: "01722222222", role: "donor", bloodGroup: "B+", district: "Dhaka", area: "Gulshan", verified: true, donations: 15, honeyPoints: 450 },
  { name: "Karim Hossain", email: "karim@bloodbee.bd", phone: "01733333333", role: "donor", bloodGroup: "A-", district: "Dhaka", area: "Uttara", verified: true, donations: 5, honeyPoints: 150 },
  { name: "Nusrat Jahan", email: "user@bloodbee.bd", phone: "01744444444", role: "user", bloodGroup: "", district: "Dhaka", area: "Mohammadpur", verified: false, donations: 0, honeyPoints: 0 },
  { name: "Red Crescent Society", email: "org@bloodbee.bd", phone: "01755555555", role: "org", bloodGroup: "", district: "Dhaka", area: "Motijheel", verified: true, donations: 0, honeyPoints: 0 },
].map((u) => ({ ...base, ...u }));
const { insertedIds } = await db.collection("users").insertMany(users);
const id = (i) => insertedIds[i];

await db.collection("comments").insertMany([
  { donorId: id(1), by: id(4), byName: "Shamim", text: "Punctual and so kind. Thank you!", rating: 5, createdAt: new Date() },
  { donorId: id(1), by: id(4), byName: "Fatema", text: "He saved my child's life.", rating: 5, createdAt: new Date() },
  { donorId: id(2), by: id(4), byName: "Rafiq", text: "Very responsive, arrived early.", rating: 5, createdAt: new Date() },
  { donorId: id(3), by: id(4), byName: "Nusrat", text: "Super friendly and quick to respond.", rating: 5, createdAt: new Date() },
]);

await db.collection("blood_banks").insertMany([
  { name: "Dhaka Medical College", area: "Bakshibazar", district: "Dhaka", phone: "", groups: ["O+", "A+", "B+"], note: "Government hospital blood bank" },
  { name: "Square Hospitals", area: "Panthapath", district: "Dhaka", phone: "", groups: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"], note: "All groups available" },
  { name: "BSMMU Blood Bank", area: "Shahbag", district: "Dhaka", phone: "", groups: ["O+", "O-", "B+"], note: "24/7 emergency service" },
  { name: "Chattogram Medical College", area: "Panchlaish", district: "Chattogram", phone: "", groups: ["A+", "B+", "O+"], note: "" },
  { name: "Sylhet MAG Osmani Medical", area: "Sylhet Sadar", district: "Sylhet", phone: "", groups: ["A+", "O+", "AB+"], note: "" },
].map((b) => ({ ...b, createdAt: new Date() })));

await db.collection("campaigns").insertMany([
  { title: "Ramna Park Mega Camp", organizer: "Red Crescent Society", district: "Dhaka", date: "2027-02-15", time: "9 AM - 5 PM", venue: "Ramna Park, Dhaka", banner: "", description: "Open to all healthy adults. Bring your NID.", attendees: [], createdBy: id(5) },
  { title: "BUET Blood Donation Drive", organizer: "Student Council", district: "Chattogram", date: "2027-02-20", time: "Campus Event", venue: "Campus", banner: "", description: "Student-run drive with free snacks for donors.", attendees: [], createdBy: id(5) },
  { title: "Corporate Hive Drive", organizer: "Grameenphone CSR", district: "Sylhet", date: "2027-02-28", time: "Office Hours", venue: "Corporate office", banner: "", description: "Employees and families welcome.", attendees: [], createdBy: id(5) },
].map((c) => ({ ...c, createdAt: new Date() })));

await db.collection("requests").insertMany([
  { userId: id(4), patientName: "Mr. Alam", bloodGroup: "O+", hospital: "Dhaka Medical College Hospital", district: "Dhaka", units: 2, contactPhone: "01744444444", note: "Surgery tomorrow morning.", urgent: true, status: "open", responders: [], createdAt: new Date() },
]);

console.log("Seeded: 6 users, 5 blood banks, 3 campaigns, 1 request");
console.log("Admin login -> admin@bloodbee.bd / BloodBee123");
process.exit(0);
