import request from "supertest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it, expect } from "vitest";
import { createApp } from "../src/app.js";
import { tmpDir } from "./helpers.js";

const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
    "base64"
);

// Remplit un dossier avec n faux dessins : d00 est le plus ancien
function fillDir(n) {
    const uploadDir = fs.mkdtempSync(path.join(os.tmpdir(), "list-"));
    const now = Date.now() / 1000;
    for (let i = 0; i < n; i++) {
        const file = path.join(uploadDir, `d${String(i).padStart(2, "0")}.png`);
        fs.writeFileSync(file, "x");
        fs.utimesSync(file, now - (100 - i), now - (100 - i));
    }
    return uploadDir;
}

describe("limite de 30 dessins", () => {
    it("GET ne renvoie que les 30 plus récents", async () => {
        const uploadDir = fillDir(32);
        const res = await request(createApp({ uploadDir, dataDir: tmpDir("data") })).get("/api/drawings");
        expect(res.status).toBe(200);
        expect(res.body).toHaveLength(30);
        const ids = res.body.map((d) => d.id);
        expect(ids).not.toContain("d00");
        expect(ids).toContain("d31");
    });

    it("POST supprime du disque les plus anciens au-delà de 30", async () => {
        const uploadDir = fillDir(30);
        const app = createApp({ uploadDir, dataDir: tmpDir("data"), moderate: async () => ({ flagged: false }) });
        const res = await request(app)
            .post("/api/drawings")
            .attach("image", png, { filename: "d.png", contentType: "image/png" });
        expect(res.status).toBe(201);
        const files = fs.readdirSync(uploadDir);
        expect(files).toHaveLength(30);
        expect(files).not.toContain("d00.png");
        expect(files).toContain("d29.png");
        expect(files).toContain(`${res.body.id}.png`);
    });
});