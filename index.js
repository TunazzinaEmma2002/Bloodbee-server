import "dotenv/config";
import express from "express";
import cors from "cors";
import auth from "./routes/auth.js";
import donors from "./routes/donors.js";
import requests from "./routes/requests.js";
import campaigns from "./routes/campaigns.js";
import banks from "./routes/banks.js";
import gallery from "./routes/gallery.js";
import payments from "./routes/payments.js";
import admin from "./routes/admin.js";
import stats from "./routes/stats.js";

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL || true }));
app.use(express.json({ limit: "1mb" }));

app.get("/", (_req, res) => res.json({ app: "BloodBee API", status: "buzzing" }));
app.use("/api/auth", auth);
app.use("/api/donors", donors);
app.use("/api/requests", requests);
app.use("/api/campaigns", campaigns);
app.use("/api/banks", banks);
app.use("/api/gallery", gallery);
app.use("/api/payments", payments);
app.use("/api/admin", admin);
app.use("/api/stats", stats);

app.use((_req, res) => res.status(404).json({ error: "Not found" }));
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Server error. Please try again." });
});

const port = process.env.PORT || 5000;
if (!process.env.VERCEL) app.listen(port, () => console.log(`BloodBee API on http://localhost:${port}`));

export default app;
