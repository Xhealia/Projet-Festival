import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { notify } from "../src/notify.js";

let fetchMock;

beforeEach(() => {
    fetchMock = vi.fn(async () => ({ ok: true, status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("WEBHOOK_ALERTS_URL", "https://discord.example/alertes");
    vi.stubEnv("WEBHOOK_DRAWINGS_URL", "https://discord.example/dessins");
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
});

describe("notify", () => {
    it("n'appelle rien si l'URL du salon est absente", async () => {
        vi.stubEnv("WEBHOOK_ALERTS_URL", "");
        await notify("alerts", "t-absent", "bonjour");
        expect(fetchMock.mock.calls).toHaveLength(0);
    });

    it("envoie un POST JSON vers le salon des alertes", async () => {
        await notify("alerts", "t-envoi", "bonjour la mer");
        expect(fetchMock.mock.calls).toHaveLength(1);
        const [url, options] = fetchMock.mock.calls[0];
        expect(url).toBe("https://discord.example/alertes");
        expect(options.method).toBe("POST");
        expect(JSON.parse(options.body).content.includes("bonjour la mer")).toBe(true);
    });

    it("choisit l'URL selon le salon", async () => {
        await notify("drawings", "t-salon", "un dessin");
        expect(fetchMock.mock.calls[0][0]).toBe("https://discord.example/dessins");
    });

    it("joint l'image au message quand on en fournit une", async () => {
        await notify("drawings", "t-image", "un dessin", { image: Buffer.from("png") });
        const [, options] = fetchMock.mock.calls[0];
        expect(options.body instanceof FormData).toBe(true);
        expect(options.body.has("files[0]")).toBe(true);
        expect(options.body.has("payload_json")).toBe(true);
    });

    it("limite la fréquence des messages d'un même type et d'un même salon", async () => {
        await notify("alerts", "t-limite", "un", { throttleMs: 60000 });
        await notify("alerts", "t-limite", "deux", { throttleMs: 60000 });
        expect(fetchMock.mock.calls).toHaveLength(1);
    });

    it("ne lève pas d'erreur si le réseau échoue", async () => {
        vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("réseau coupé"); }));
        await notify("alerts", "t-reseau", "bonjour");
        expect(true).toBe(true); // on arrive ici : aucune exception
    });

    it("ne lève pas d'erreur si le webhook répond une erreur", async () => {
        vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 404 })));
        await notify("alerts", "t-404", "bonjour");
        expect(true).toBe(true);
    });

    it("tague le rôle admin quand mentionRole est demandé", async () => {
        vi.stubEnv("DISCORD_ADMIN_ROLE_ID", "123456");
        await notify("alerts", "t-role", "à valider", { mentionRole: true });
        const body = JSON.parse(fetchMock.mock.calls[0][1].body);
        expect(body.content.startsWith("<@&123456> ")).toBe(true);
        expect(body.allowed_mentions).toEqual({ roles: ["123456"] });
    });

    it("ne tague personne si mentionRole n'est pas demandé", async () => {
        vi.stubEnv("DISCORD_ADMIN_ROLE_ID", "123456");
        await notify("alerts", "t-sans-role", "info");
        const body = JSON.parse(fetchMock.mock.calls[0][1].body);
        expect(body.content.includes("<@&")).toBe(false);
        expect(body.allowed_mentions).toBe(undefined);
    });

    it("n'ajoute pas de tag si l'identifiant du rôle n'est pas configuré", async () => {
        vi.stubEnv("DISCORD_ADMIN_ROLE_ID", "");
        await notify("alerts", "t-role-vide", "à valider", { mentionRole: true });
        const body = JSON.parse(fetchMock.mock.calls[0][1].body);
        expect(body.content.includes("<@&")).toBe(false);
    });
});
