import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import "dotenv/config";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import connectDB from "./config/db.js";
import authRouter from "./routes/authRoutes.js";
import rankRouter from "./routes/rankRoutes.js";
import analysisRouter from "./routes/analysisRoutes.js";
import { startRankTrackingCron } from "./cron/rankTrackingCron.js";
import Analysis from "./models/Analysis.js";
import KeywordTracking from "./models/keywordTracking.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIST = path.resolve(__dirname, "../client/dist");

const app = express();

const allowedOrigins = process.env.CLIENT_URL
    ? process.env.CLIENT_URL.split(",").map((o) => o.trim())
    : null;

app.use(cors(allowedOrigins ? { origin: allowedOrigins } : {}));
app.use(express.json({ limit: "1mb" }));

// API routes
app.get("/api/health", (req, res) => res.json({ success: true, status: "ok" }));
app.use("/api/auth", authRouter);
app.use("/api/rank", rankRouter);
app.use("/api/analysis", analysisRouter);

// Unknown API routes return JSON 404 instead of the SPA
app.use("/api", (req, res) =>
    res.status(404).json({ success: false, message: "Route not found" })
);

// Serve the built React client (single-service deployment)
if (fs.existsSync(CLIENT_DIST)) {
    app.use(express.static(CLIENT_DIST));
    app.get(/.*/, (req, res) => res.sendFile(path.join(CLIENT_DIST, "index.html")));
} else {
    app.get("/", (req, res) => res.send("Server is running"));
}

const PORT = process.env.PORT || 5000;

const start = async () => {
    await connectDB();

    // Jobs interrupted by a restart can never finish: mark them failed so users can retry
    if (mongoose.connection.readyState === 1) try {
        await Analysis.updateMany({ status: "processing" }, { status: "failed", error: "Interrupted by a server restart" });
        await KeywordTracking.updateMany({ status: "checking" }, { status: "failed" });
    } catch (error) {
        console.error("Startup cleanup error:", error.message);
    }

    startRankTrackingCron();
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
};

start();
