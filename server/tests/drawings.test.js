import request from "supertest";
import fs from "node:fs";
import { describe, it, expect, beforeEach } from "vitest";
import { createApp } from "../src/app.js";
import { png, tmpDir } from "./helpers.js";

let uploadDir;
let dataDir;
beforeEach(() => {
    uploadDir = tmpDir("draw");
    dataDir = tmpDir("data");
});

const send = (app) =>
    request(app)
        .post("/api/drawings")
        .attach("image", png, { filename: "d.png", contentType: "image/png" });

const make = (moderate) => createApp({ uploadDir, dataDir, moderate });

describe("POST /api/drawings", () => {
    it("accepte un dessin conforme (201)", async () => {
        const res = await send(make(async () => ({ flagged: false })));
        expect(res.status).toBe(201);
        expect(res.body.status).toBe("approved");
        expect(fs.readdirSync(uploadDir)).toHaveLength(1);
    });

    it("refuse un dessin signalé (422) sans le sauvegarder", async () => {
        const res = await send(make(async () => ({ flagged: true })));
        expect(res.status).toBe(422);
        expect(fs.readdirSync(uploadDir)).toHaveLength(0);
    });

    it("met le dessin en attente (202) si un service est en panne", async () => {
        const res = await send(
            make(async () => ({ flagged: false, pending: true, down: ["sightengine"] }))
        );
        expect(res.status).toBe(202);
        expect(res.body.status).toBe("pending");
        // pas dans l'aquarium, mais dans le dossier des dessins en attente
        expect(fs.existsSync(uploadDir) ? fs.readdirSync(uploadDir) : []).toHaveLength(0);
        expect(fs.readdirSync(`${dataDir}/pending`).filter((f) => f.endsWith(".png"))).toHaveLength(1);
    });

    it("répond 503 si le serveur a une erreur inattendue", async () => {
        const res = await send(
            make(async () => {
                throw new Error("boom");
            })
        );
        expect(res.status).toBe(503);
        expect(fs.existsSync(uploadDir) ? fs.readdirSync(uploadDir) : []).toHaveLength(0);
    });

    it("répond 400 sans fichier", async () => {
        const res = await request(make(async () => ({ flagged: false }))).post("/api/drawings");
        expect(res.status).toBe(400);
    });

    it("note chaque résultat dans le journal", async () => {
        await send(make(async () => ({ flagged: true, reason: "text", ms: 5, ops: { ocr: 1 }, down: [] })));
        await send(make(async () => ({ flagged: false, ms: 7, ops: { sightengine: 1 }, down: [] })));
        const lines = fs.readFileSync(`${dataDir}/events.jsonl`, "utf8").trim().split("\n");
        const types = lines.map((l) => JSON.parse(l).type);
        expect(types).toEqual(["rejected", "accepted"]);
    });
});