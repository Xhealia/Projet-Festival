import request from "supertest";
import fs from "node:fs";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createApp } from "../src/app.js";
import { hashPassword } from "../src/auth.js";
import { png, tmpDir } from "./helpers.js";

let uploadDir;
let dataDir;
let app;

beforeEach(() => {
    uploadDir = tmpDir("up");
    dataDir = tmpDir("data");
    vi.stubEnv("ADMIN_USER", "animateur");
    vi.stubEnv("ADMIN_PASSWORD_HASH", hashPassword("mot-de-passe-test"));
    vi.stubEnv("SESSION_SECRET", "secret-de-test-secret-de-test");
    app = createApp({ uploadDir, dataDir, moderate: async () => ({ flagged: false }) });
});

afterEach(() => vi.unstubAllEnvs());

// Se connecte et renvoie le cookie de session
async function login(a = app) {
    const res = await request(a)
        .post("/api/admin/login")
        .send({ user: "animateur", password: "mot-de-passe-test" });
    expect(res.status).toBe(200);
    return res.headers["set-cookie"][0].split(";")[0];
}

const addPending = (a = app) =>
    request(createApp({
        uploadDir,
        dataDir,
        moderate: async () => ({ flagged: false, pending: true, down: ["ocr"] }),
    }))
        .post("/api/drawings")
        .attach("image", png, { filename: "d.png", contentType: "image/png" });

describe("connexion admin", () => {
    it("accepte le bon identifiant et mot de passe, avec un cookie sécurisé", async () => {
        const res = await request(app)
            .post("/api/admin/login")
            .send({ user: "animateur", password: "mot-de-passe-test" });
        expect(res.status).toBe(200);
        const cookie = res.headers["set-cookie"][0];
        expect(cookie.includes("HttpOnly")).toBe(true);
        expect(cookie.includes("SameSite=Strict")).toBe(true);
    });

    it("refuse un mauvais mot de passe (401) et un mauvais identifiant", async () => {
        const a = await request(app).post("/api/admin/login").send({ user: "animateur", password: "non" });
        const b = await request(app).post("/api/admin/login").send({ user: "autre", password: "mot-de-passe-test" });
        expect(a.status).toBe(401);
        expect(b.status).toBe(401);
        expect(a.headers["set-cookie"]).toBe(undefined);
    });

    it("bloque après 5 échecs (429), même avec le bon mot de passe", async () => {
        for (let i = 0; i < 5; i++) {
            await request(app).post("/api/admin/login").send({ user: "animateur", password: "non" });
        }
        const res = await request(app)
            .post("/api/admin/login")
            .send({ user: "animateur", password: "mot-de-passe-test" });
        expect(res.status).toBe(429);
    });

    it("répond 503 si l'administration n'est pas configurée", async () => {
        vi.stubEnv("ADMIN_PASSWORD_HASH", "");
        const res = await request(app).post("/api/admin/login").send({ user: "animateur", password: "x" });
        expect(res.status).toBe(503);
    });

    it("/me dit si on est connecté", async () => {
        const anon = await request(app).get("/api/admin/me");
        expect(anon.body.user).toBe(null);
        const cookie = await login();
        const me = await request(app).get("/api/admin/me").set("Cookie", cookie);
        expect(me.body.user).toBe("animateur");
    });

    it("la déconnexion efface le cookie", async () => {
        const res = await request(app).post("/api/admin/logout");
        expect(res.headers["set-cookie"][0].includes("Max-Age=0")).toBe(true);
    });
});

describe("protection des routes admin", () => {
    it("renvoie 401 sans connexion, sur toutes les routes", async () => {
        const calls = [
            request(app).get("/api/admin/pending"),
            request(app).get("/api/admin/drawings"),
            request(app).get("/api/admin/stats"),
            request(app).delete("/api/admin/drawings"),
            request(app).delete("/api/admin/drawings/abc"),
            request(app).post("/api/admin/pending/abc/approve"),
            request(app).post("/api/admin/pending/abc/reject"),
            request(app).get("/api/admin/pending/abc/image"),
        ];
        for (const call of calls) expect((await call).status).toBe(401);
    });

    it("refuse un cookie falsifié", async () => {
        const res = await request(app).get("/api/admin/stats").set("Cookie", "session=faux.faux");
        expect(res.status).toBe(401);
    });

    it("refuse une requête venant d'un autre site (Origin)", async () => {
        const cookie = await login();
        const res = await request(app)
            .delete("/api/admin/drawings")
            .set("Cookie", cookie)
            .set("Origin", "https://site-pirate.example");
        expect(res.status).toBe(403);
    });
});

describe("validation manuelle", () => {
    it("liste, affiche puis accepte un dessin en attente", async () => {
        await addPending();
        const cookie = await login();
        const list = await request(app).get("/api/admin/pending").set("Cookie", cookie);
        expect(list.body).toHaveLength(1);
        const { id, url } = list.body[0];

        const img = await request(app).get(url).set("Cookie", cookie);
        expect(img.status).toBe(200);
        expect(img.headers["content-type"]).toBe("image/png");

        const ok = await request(app).post(`/api/admin/pending/${id}/approve`).set("Cookie", cookie);
        expect(ok.status).toBe(200);
        expect(fs.readdirSync(uploadDir)).toEqual([`${id}.png`]);
        const after = await request(app).get("/api/admin/pending").set("Cookie", cookie);
        expect(after.body).toHaveLength(0);
        const pub = await request(app).get("/api/drawings");
        expect(pub.body.map((d) => d.id)).toEqual([id]);
    });

    it("refuse un dessin en attente : rien dans l'aquarium", async () => {
        await addPending();
        const cookie = await login();
        const { id } = (await request(app).get("/api/admin/pending").set("Cookie", cookie)).body[0];
        const res = await request(app).post(`/api/admin/pending/${id}/reject`).set("Cookie", cookie);
        expect(res.status).toBe(200);
        expect(fs.existsSync(uploadDir) ? fs.readdirSync(uploadDir) : []).toHaveLength(0);
        expect((await request(app).get("/api/admin/pending").set("Cookie", cookie)).body).toHaveLength(0);
    });

    it("répond 404 pour un dessin inconnu ou un identifiant piégé", async () => {
        const cookie = await login();
        const a = await request(app).post("/api/admin/pending/inconnu/approve").set("Cookie", cookie);
        const b = await request(app).get("/api/admin/pending/..%2F..%2Fsecret/image").set("Cookie", cookie);
        expect(a.status).toBe(404);
        expect(b.status).toBe(404);
    });
});

describe("gestion de l'aquarium et stats", () => {
    async function fill(n) {
        for (let i = 0; i < n; i++) {
            await request(app)
                .post("/api/drawings")
                .attach("image", png, { filename: "d.png", contentType: "image/png" });
        }
    }

    it("supprime un seul dessin", async () => {
        await fill(2);
        const cookie = await login();
        const list = (await request(app).get("/api/admin/drawings").set("Cookie", cookie)).body;
        expect(list).toHaveLength(2);
        const res = await request(app).delete(`/api/admin/drawings/${list[0].id}`).set("Cookie", cookie);
        expect(res.status).toBe(200);
        expect(fs.readdirSync(uploadDir)).toHaveLength(1);
        const again = await request(app).delete(`/api/admin/drawings/${list[0].id}`).set("Cookie", cookie);
        expect(again.status).toBe(404);
    });

    it("refuse de supprimer hors du dossier", async () => {
        const cookie = await login();
        const res = await request(app).delete("/api/admin/drawings/..%2F..%2Fetc").set("Cookie", cookie);
        expect([400, 404]).toContain(res.status);
    });

    it("vide tout l'aquarium", async () => {
        await fill(3);
        const cookie = await login();
        const res = await request(app).delete("/api/admin/drawings").set("Cookie", cookie);
        expect(res.body.count).toBe(3);
        expect(fs.readdirSync(uploadDir)).toHaveLength(0);
    });

    it("calcule les statistiques à partir du journal", async () => {
        await fill(2);
        await addPending();
        const cookie = await login();
        await request(app).delete("/api/admin/drawings").set("Cookie", cookie);
        const stats = (await request(app).get("/api/admin/stats").set("Cookie", cookie)).body;
        expect(stats.submissions).toBe(3);
        expect(stats.accepted).toBe(2);
        expect(stats.pending).toBe(1);
        expect(stats.pendingNow).toBe(1);
        expect(stats.cleared).toBe(2);
        expect(stats.perHour).toHaveLength(24);
    });
});
