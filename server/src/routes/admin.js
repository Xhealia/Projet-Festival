import { Router } from "express";
import fs from "node:fs/promises";
import path from "node:path";
import {
    createLimiter,
    createSession,
    parseCookies,
    readSession,
    safeEqual,
    verifyPassword,
} from "../auth.js";
import { isValidId } from "../store.js";
import { computeStats } from "../stats.js";
import { listByDate, publishDrawing } from "./drawings.js";
import { notify } from "../notify.js";

const COOKIE = "session";
const SESSION_MS = 8 * 3600 * 1000; // 8 heures

// Lecture de la configuration à chaque requête (facile à tester)
const config = () => ({
    user: process.env.ADMIN_USER,
    hash: process.env.ADMIN_PASSWORD_HASH,
    secret: process.env.SESSION_SECRET,
});
const isConfigured = ({ user, hash, secret }) => Boolean(user && hash && secret);

function cookieHeader(value, maxAgeS) {
    const secure = process.env.COOKIE_SECURE === "true" ? "; Secure" : "";
    return `${COOKIE}=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAgeS}${secure}`;
}

export function adminRouter({ uploadDir, store }) {
    const router = Router();
    const limiter = createLimiter();

    // Protection supplémentaire : une requête qui modifie quelque chose doit
    // venir de notre propre site (en-tête Origin = adresse du site).
    router.use((req, res, next) => {
        const origin = req.headers.origin;
        if (req.method !== "GET" && origin) {
            let host = "";
            try {
                host = new URL(origin).host;
            } catch {
                // origine illisible : refusée plus bas
            }
            if (host !== req.headers.host) return res.status(403).json({ error: "Origine refusée" });
        }
        res.set("Cache-Control", "no-store");
        next();
    });

    const currentUser = (req) =>
        readSession(parseCookies(req.headers.cookie)[COOKIE], config().secret);

    // ----- Connexion -----
    router.post("/login", (req, res) => {
        const cfg = config();
        if (!isConfigured(cfg)) return res.status(503).json({ error: "Administration non configurée" });
        if (limiter.blocked(req.ip)) {
            return res.status(429).json({ error: "Trop d’essais, réessaie dans 15 minutes" });
        }
        const { user = "", password = "" } = req.body ?? {};
        // On vérifie toujours les deux, pour ne pas révéler lequel est faux
        const userOk = safeEqual(user, cfg.user);
        const passOk = verifyPassword(password, cfg.hash);
        if (!(userOk && passOk)) {
            limiter.fail(req.ip);
            return res.status(401).json({ error: "Identifiant ou mot de passe incorrect" });
        }
        limiter.reset(req.ip);
        const token = createSession(cfg.user, cfg.secret, SESSION_MS);
        res.set("Set-Cookie", cookieHeader(token, SESSION_MS / 1000));
        res.json({ user: cfg.user });
    });

    router.post("/logout", (_req, res) => {
        res.set("Set-Cookie", cookieHeader("", 0));
        res.json({ ok: true });
    });

    router.get("/me", (req, res) => {
        const cfg = config();
        const user = isConfigured(cfg) ? currentUser(req) : null;
        res.json({ configured: isConfigured(cfg), user });
    });

    // ----- Tout ce qui suit demande d'être connecté -----
    router.use((req, res, next) => {
        if (!currentUser(req)) return res.status(401).json({ error: "Connexion requise" });
        next();
    });

    // Dessins à valider
    router.get("/pending", async (_req, res) => {
        const list = await store.listPending();
        res.json(
            list.map((p) => ({
                id: p.id,
                createdAt: p.createdAt,
                down: p.down ?? [],
                url: `/api/admin/pending/${p.id}/image`,
            }))
        );
    });

    router.get("/pending/:id/image", async (req, res) => {
        const file = await store.pendingImagePath(req.params.id);
        if (!file) return res.status(404).json({ error: "Introuvable" });
        res.type("png").sendFile(path.resolve(file));
    });

    router.post("/pending/:id/approve", async (req, res) => {
        const file = await store.pendingImagePath(req.params.id);
        if (!file) return res.status(404).json({ error: "Introuvable" });
        const buffer = await fs.readFile(file);
        await publishDrawing({ uploadDir, store, buffer, id: req.params.id });
        await store.removePending(req.params.id);
        await store.log("manual_accepted", { id: req.params.id });
        notify("drawings", "approved", "🎨 Dessin accepté à la main", { image: buffer });
        res.json({ status: "approved" });
    });

    router.post("/pending/:id/reject", async (req, res) => {
        const file = await store.pendingImagePath(req.params.id);
        if (!file) return res.status(404).json({ error: "Introuvable" });
        await store.removePending(req.params.id);
        await store.log("manual_rejected", { id: req.params.id });
        res.json({ status: "rejected" });
    });

    // Dessins de l'aquarium
    router.get("/drawings", async (_req, res) => {
        const files = (await listByDate(uploadDir)).reverse(); // récents d'abord
        res.json(files.map((f) => ({ id: f.name.replace(".png", ""), url: `/uploads/${f.name}` })));
    });

    router.delete("/drawings/:id", async (req, res) => {
        const { id } = req.params;
        if (!isValidId(id)) return res.status(400).json({ error: "Identifiant invalide" });
        try {
            await fs.unlink(path.join(uploadDir, `${id}.png`));
        } catch {
            return res.status(404).json({ error: "Introuvable" });
        }
        await store.log("deleted", { id });
        res.json({ ok: true });
    });

    router.delete("/drawings", async (_req, res) => {
        const files = await listByDate(uploadDir);
        await Promise.all(files.map((f) => fs.unlink(path.join(uploadDir, f.name))));
        await store.log("cleared", { count: files.length });
        res.json({ ok: true, count: files.length });
    });

    // Statistiques
    router.get("/stats", async (_req, res) => {
        const events = await store.readEvents();
        const pendingNow = await store.countPending();
        const limit = Number(process.env.SIGHTENGINE_DAILY_LIMIT || 500);
        res.json(computeStats(events, { pendingNow, limit }));
    });

    return router;
}