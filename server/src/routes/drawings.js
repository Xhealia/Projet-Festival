import { Router } from "express";
import multer from "multer";
import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { notify } from "../notify.js";

const MAX_DISPLAYED = 30;

// Dessins triés du plus ancien au plus récent
async function listByDate(uploadDir) {
    const names = (await fs.readdir(uploadDir)).filter((f) => f.endsWith(".png"));
    const files = await Promise.all(
        names.map(async (f) => ({
            name: f,
            time: (await fs.stat(path.join(uploadDir, f))).mtimeMs,
        }))
    );
    return files.sort((a, b) => a.time - b.time);
}

// Supprime les plus anciens dessins au-delà de la limite
async function pruneOldest(uploadDir) {
    const files = await listByDate(uploadDir);
    const extra = files.slice(0, Math.max(0, files.length - MAX_DISPLAYED));
    await Promise.all(extra.map((f) => fs.unlink(path.join(uploadDir, f.name))));
}

export function drawingsRouter({ moderate, uploadDir }) {
    const router = Router();
    const upload = multer({
        storage: multer.memoryStorage(),
        limits: { fileSize: 5 * 1024 * 1024 },
        fileFilter: (_req, file, cb) => cb(null, file.mimetype === "image/png")
    });

    router.post("/", upload.single("image"), async (req, res) => {
        if (!req.file) return res.status(400).json({ error: "PNG manquant ou invalide" });
        try {
            const verdict = await moderate(req.file.buffer, req.file.mimetype);
            if (verdict.flagged) {
                notify("alerts", "rejected", `🚫 Dessin refusé (${verdict.reason ?? "contenu non conforme"})`);
                return res.status(422).json({ status: "rejected", reason: "Contenu non conforme" });
            }
            const id = randomUUID();
            await fs.mkdir(uploadDir, { recursive: true });
            await fs.writeFile(path.join(uploadDir, `${id}.png`), req.file.buffer);
            try {
                await pruneOldest(uploadDir);
            } catch (err) {
                console.error("Nettoyage impossible :", err);
            }
            notify("drawings", "approved", "🎨 Nouveau dessin accepté", { image: req.file.buffer });
            return res.status(201).json({ status: "approved", id, url: `/uploads/${id}.png` });
        } catch (err) {
            console.error(err);
            notify("alerts", "unavailable", `⚠️ Modération indisponible : ${err.message}`, {
                throttleMs: 5 * 60 * 1000, // au plus un message toutes les 5 minutes
            });
            return res.status(503).json({ error: "Modération indisponible, réessaie plus tard" });
        }
    });

    router.get("/", async (_req, res) => {
        await fs.mkdir(uploadDir, { recursive: true });
        const recent = (await listByDate(uploadDir)).slice(-MAX_DISPLAYED);
        res.json(recent.map((f) => ({ id: f.name.replace(".png", ""), url: `/uploads/${f.name}` })));
    });

    return router;
}