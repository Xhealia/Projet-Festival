import express from "express";
import cors from "cors";
import path from "node:path";
import { moderateImage } from "./moderation.js";
import { drawingsRouter } from "./routes/drawings.js";
import { adminRouter } from "./routes/admin.js";
import { createStore } from "./store.js";

export function createApp({
    moderate = moderateImage,
    uploadDir = process.env.UPLOAD_DIR || path.resolve("uploads"),
    dataDir = process.env.DATA_DIR || path.resolve("data"),
    store = createStore({ dataDir }),
} = {}) {
    const app = express();
    app.set("trust proxy", 1); // derrière Nginx : req.ip = vraie adresse du visiteur
    app.use(cors());
    app.use(express.json());
    app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
    app.use("/api/drawings", drawingsRouter({ moderate, uploadDir, store }));
    app.use("/api/admin", adminRouter({ uploadDir, store }));
    app.use("/uploads", express.static(uploadDir));
    return app;
}
