import { Router } from "express";
import multer from "multer";
import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { notify } from "../notify.js";
import { sightengineOpsToday } from "../stats.js";

export const MAX_DISPLAYED = 30;
const MAX_PENDING = Number(process.env.MAX_PENDING || 50);
const QUOTA_LIMIT = Number(process.env.SIGHTENGINE_DAILY_LIMIT || 500);
const QUOTA_ALERT = 0.8; // alerte à 80 % du quota

// Dessins triés du plus ancien au plus récent
export async function listByDate(uploadDir) {
    let names;
    try {
        names = (await fs.readdir(uploadDir)).filter((f) => f.endsWith(".png"));
    } catch {
        return [];
    }
    const files = await Promise.all(
        names.map(async (f) => ({
            name: f,
            time: (await fs.stat(path.join(uploadDir, f))).mtimeMs,
        }))
    );
    return files.sort((a, b) => a.time - b.time);
}

// Supprime les plus anciens dessins au-delà de la limite. Renvoie combien.
export async function pruneOldest(uploadDir) {
    const files = await listByDate(uploadDir);
    const extra = files.slice(0, Math.max(0, files.length - MAX_DISPLAYED));
    await Promise.all(extra.map((f) => fs.unlink(path.join(uploadDir, f.name))));
    return extra.length;
}

// Écrit un dessin dans l'aquarium, supprime les plus anciens, journalise
export async function publishDrawing({ uploadDir, store, buffer, id = randomUUID() }) {
    await fs.mkdir(uploadDir, { recursive: true });
    await fs.writeFile(path.join(uploadDir, `${id}.png`), buffer);
    try {
        const pruned = await pruneOldest(uploadDir);
        if (pruned > 0) await store.log("pruned", { count: pruned });
    } catch (err) {
        console.error("Nettoyage impossible :", err);
    }
    return id;
}

// Prévient dans #alertes quand 80 % du quota Sightengine du jour est atteint
async function checkQuota(store) {
    const used = sightengineOpsToday(await store.readEvents());
    if (used >= QUOTA_LIMIT * QUOTA_ALERT) {
        const pct = Math.round((used / QUOTA_LIMIT) * 100);
        notify("alerts", "quota", `Quota Sightengine à ${pct} % (${used}/${QUOTA_LIMIT} opérations aujourd’hui)`, {
            throttleMs: 24 * 3600 * 1000,
        });
    }
}

export function drawingsRouter({ moderate, uploadDir, store }) {
    const router = Router();
    const upload = multer({
        storage: multer.memoryStorage(),
        limits: { fileSize: 5 * 1024 * 1024 },
        fileFilter: (_req, file, cb) => cb(null, file.mimetype === "image/png"),
    });

    router.post("/", upload.single("image"), async (req, res) => {
        if (!req.file) return res.status(400).json({ error: "PNG manquant ou invalide" });
        try {
            const verdict = await moderate(req.file.buffer, req.file.mimetype);
            const info = { ms: verdict.ms, ops: verdict.ops, down: verdict.down ?? [] };

            // 1. Refusé par la modération
            if (verdict.flagged) {
                await store.log("rejected", { reason: verdict.reason, ...info });
                notify("alerts", "rejected", `Dessin refusé (${verdict.reason ?? "contenu non conforme"})`);
                await checkQuota(store);
                return res.status(422).json({ status: "rejected", reason: "Contenu non conforme" });
            }

            // 2. Un service est en panne : un animateur doit valider à la main
            if (verdict.pending) {
                if ((await store.countPending()) >= MAX_PENDING) {
                    return res.status(503).json({ error: "Trop de dessins en attente, réessaie plus tard" });
                }
                const id = await store.addPending(req.file.buffer, { down: info.down });
                await store.log("pending", { id, ...info });
                const count = await store.countPending();
                const link = process.env.PUBLIC_URL ? ` ${process.env.PUBLIC_URL}/admin` : "";
                notify(
                    "alerts",
                    "pending",
                    `🕵️ ${count} dessin(s) à valider à la main (service en panne : ${info.down.join(", ")}).${link}`,
                    { throttleMs: 60 * 1000, mentionRole: true }
                );
                await checkQuota(store);
                return res.status(202).json({ status: "pending" });
            }

            // 3. Accepté automatiquement
            const id = await publishDrawing({ uploadDir, store, buffer: req.file.buffer });
            await store.log("accepted", { id, ...info });
            notify("drawings", "approved", "Nouveau dessin accepté", { image: req.file.buffer });
            await checkQuota(store);
            return res.status(201).json({ status: "approved", id, url: `/uploads/${id}.png` });
        } catch (err) {
            console.error(err);
            notify("alerts", "unavailable", `Erreur serveur : ${err.message}`, {
                throttleMs: 5 * 60 * 1000, // au plus un message toutes les 5 minutes
            });
            return res.status(503).json({ error: "Service indisponible, réessaie plus tard" });
        }
    });

    router.get("/", async (_req, res) => {
        const recent = (await listByDate(uploadDir)).slice(-MAX_DISPLAYED);
        res.json(recent.map((f) => ({ id: f.name.replace(".png", ""), url: `/uploads/${f.name}` })));
    });

    return router;
}