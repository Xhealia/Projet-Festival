import request from "supertest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createApp } from "../src/app";

const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
    "base64"
);

let uploadDir;
let fetchMock;

beforeEach(() => {
    uploadDir = fs.mkdtempSync(path.join(os.tmpdir(), "hook-"));
    fetchMock = vi.fn(async () => ({ ok: true, status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("WEBHOOK_ALERTS_URL", "https://discord.example/alertes");
    vi.stubEnv("WEBHOOK_DRAWINGS_URL", "https://discord.example/dessins");
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
});

const send = (app) =>
    request(app)
        .post("/api/drawings")
        .attach("image", png, { filename: "d.png", contentType: "image/png" });

describe("webhook déclenché par l'API", () => {
    it("prévient quand un dessin est refusé", async () => {
        const app = createApp({
            uploadDir,
            moderate: async () => ({ flagged: true, reason: "text" }),
        });
        const res = await send(app);
        expect(res.status).toBe(422);
        expect(fetchMock.mock.calls).toHaveLength(1);
        expect(fetchMock.mock.calls[0][0]).toBe("https://discord.example/alertes");
        const body = JSON.parse(fetchMock.mock.calls[0][1].body);
        expect(body.content.includes("refusé (text)")).toBe(true);
    });

    it("prévient quand la modération est indisponible", async () => {
        const app = createApp({
            uploadDir,
            moderate: async () => {
                throw new Error("OCR indisponible (500)");
            },
        });
        const res = await send(app);
        expect(res.status).toBe(503);
        expect(fetchMock.mock.calls).toHaveLength(1);
        expect(fetchMock.mock.calls[0][0]).toBe("https://discord.example/alertes");
        const body = JSON.parse(fetchMock.mock.calls[0][1].body);
        expect(body.content.includes("OCR indisponible (500)")).toBe(true);
    });

    it("envoie le dessin accepté, avec son image, dans le salon des dessins", async () => {
        const app = createApp({ uploadDir, moderate: async () => ({ flagged: false }) });
        const res = await send(app);
        expect(res.status).toBe(201);
        expect(fetchMock.mock.calls).toHaveLength(1);
        const [url, options] = fetchMock.mock.calls[0];
        expect(url).toBe("https://discord.example/dessins");
        expect(options.body instanceof FormData).toBe(true);
    });

    it("n'envoie rien aux alertes pour un dessin accepté", async () => {
        const app = createApp({ uploadDir, moderate: async () => ({ flagged: false }) });
        await send(app);
        const urls = fetchMock.mock.calls.map(([u]) => u);
        expect(urls.includes("https://discord.example/alertes")).toBe(false);
    });
});