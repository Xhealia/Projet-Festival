import fs from "node:fs";
import { describe, it, expect } from "vitest";
import { createStore, isValidId } from "../src/store.js";
import { png, tmpDir } from "./helpers.js";

describe("journal et dessins en attente", () => {
    it("écrit et relit les événements", async () => {
        const store = createStore({ dataDir: tmpDir("store") });
        await store.log("accepted", { id: "a" });
        await store.log("rejected", { reason: "text" });
        const events = await store.readEvents();
        expect(events.map((e) => e.type)).toEqual(["accepted", "rejected"]);
        expect(events[1].reason).toBe("text");
    });

    it("renvoie une liste vide si le journal n'existe pas", async () => {
        const store = createStore({ dataDir: tmpDir("store") });
        expect(await store.readEvents()).toEqual([]);
    });

    it("ignore une ligne abîmée du journal", async () => {
        const dataDir = tmpDir("store");
        fs.writeFileSync(`${dataDir}/events.jsonl`, '{"type":"accepted"}\nCASSÉ\n{"type":"pending"}\n');
        const events = await createStore({ dataDir }).readEvents();
        expect(events.map((e) => e.type)).toEqual(["accepted", "pending"]);
    });

    it("ajoute, liste et supprime un dessin en attente", async () => {
        const store = createStore({ dataDir: tmpDir("store") });
        const id = await store.addPending(png, { down: ["ocr"] });
        const list = await store.listPending();
        expect(list).toHaveLength(1);
        expect(list[0].id).toBe(id);
        expect(list[0].down).toEqual(["ocr"]);
        expect((await store.pendingImagePath(id)) === null).toBe(false);
        await store.removePending(id);
        expect(await store.listPending()).toHaveLength(0);
        expect(await store.pendingImagePath(id)).toBe(null);
    });

    it("refuse les identifiants dangereux", async () => {
        const store = createStore({ dataDir: tmpDir("store") });
        expect(isValidId("../secret")).toBe(false);
        expect(isValidId("a/b")).toBe(false);
        expect(isValidId("abc-123_X")).toBe(true);
        expect(await store.pendingImagePath("../../etc/passwd")).toBe(null);
    });
});