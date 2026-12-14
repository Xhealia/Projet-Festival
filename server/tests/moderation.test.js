import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { moderateImage } from "../src/moderation.js";

const buffer = Buffer.from("png");

const OCR = "api.ocr.space";
const OPENAI = "api.openai.com";
const SIGHT = "api.sightengine.com";

const jsonResponse = (body, ok = true, status = 200) => ({
    ok,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
});

// Fausses réponses des trois services. Aucun appel réel, aucun quota consommé.
function mockServices({ text = "", textFlagged = false, scores = {}, ocrDown = false, openaiDown = false, sightDown = false } = {}) {
    const fetchMock = vi.fn(async (url) => {
        if (url.includes(OCR)) {
            if (ocrDown) return jsonResponse({}, false, 500);
            return jsonResponse({ IsErroredOnProcessing: false, ParsedResults: [{ ParsedText: text }] });
        }
        if (url.includes(OPENAI)) {
            if (openaiDown) return jsonResponse({}, false, 500);
            return jsonResponse({ results: [{ flagged: textFlagged }] });
        }
        if (sightDown) return jsonResponse({}, false, 429);
        return jsonResponse({ status: "success", nudity: scores, offensive: {} });
    });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
}

const calledHosts = (fetchMock) => fetchMock.mock.calls.map(([url]) => new URL(url).host);

beforeEach(() => {
    vi.stubEnv("OCRSPACE_KEY", "test");
    vi.stubEnv("OPENAI_API_KEY", "test");
    vi.stubEnv("SIGHTENGINE_USER", "test");
    vi.stubEnv("SIGHTENGINE_SECRET", "test");
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
});

describe("moderateImage (OCR, texte, image)", () => {
    it("sans texte : n'appelle pas OpenAI et accepte un dessin propre", async () => {
        const fetchMock = mockServices({ text: "" });
        const verdict = await moderateImage(buffer);
        expect(verdict.flagged).toBe(false);
        expect(calledHosts(fetchMock)).toEqual([OCR, SIGHT]);
    });

    it("avec un texte propre : vérifie le texte puis l'image", async () => {
        const fetchMock = mockServices({ text: "bonjour la mer" });
        const verdict = await moderateImage(buffer);
        expect(verdict.flagged).toBe(false);
        expect(calledHosts(fetchMock)).toEqual([OCR, OPENAI, SIGHT]);
    });

    it("refuse un texte signalé par OpenAI sans appeler Sightengine", async () => {
        const fetchMock = mockServices({ text: "phrase douteuse", textFlagged: true });
        const verdict = await moderateImage(buffer);
        expect(verdict.flagged).toBe(true);
        expect(verdict.reason).toBe("text");
        expect(calledHosts(fetchMock)).toEqual([OCR, OPENAI]);
    });

    it("refuse un mot de la liste locale sans appeler OpenAI ni Sightengine", async () => {
        const fetchMock = mockServices({ text: "Salope" });
        const verdict = await moderateImage(buffer);
        expect(verdict.flagged).toBe(true);
        expect(calledHosts(fetchMock)).toEqual([OCR]);
    });

    it("ne confond pas un mot normal avec un mot interdit", async () => {
        mockServices({ text: "computer" });
        const verdict = await moderateImage(buffer);
        expect(verdict.flagged).toBe(false);
    });

    it("refuse une image dont un score dépasse le seuil", async () => {
        mockServices({ scores: { sexual_display: 0.99 } });
        const verdict = await moderateImage(buffer);
        expect(verdict.flagged).toBe(true);
        expect(verdict.reason).toBe("image");
    });

    it("OCR en panne : l'image est quand même analysée, puis validation humaine", async () => {
        const fetchMock = mockServices({ ocrDown: true });
        const verdict = await moderateImage(buffer);
        expect(verdict.flagged).toBe(false);
        expect(verdict.pending).toBe(true);
        expect(verdict.down).toEqual(["ocr"]);
        expect(calledHosts(fetchMock)).toEqual([OCR, SIGHT]);
    });

    it("OCR en panne mais image problématique : refus direct", async () => {
        mockServices({ ocrDown: true, scores: { sexual_display: 0.99 } });
        const verdict = await moderateImage(buffer);
        expect(verdict.flagged).toBe(true);
        expect(verdict.reason).toBe("image");
    });

    it("OpenAI en panne : validation humaine", async () => {
        mockServices({ text: "bonjour", openaiDown: true });
        const verdict = await moderateImage(buffer);
        expect(verdict.pending).toBe(true);
        expect(verdict.down).toEqual(["openai"]);
    });

    it("Sightengine en panne (quota épuisé...) : validation humaine", async () => {
        mockServices({ sightDown: true });
        const verdict = await moderateImage(buffer);
        expect(verdict.flagged).toBe(false);
        expect(verdict.pending).toBe(true);
        expect(verdict.down).toEqual(["sightengine"]);
    });

    it("un texte interdit est refusé même si Sightengine est en panne", async () => {
        mockServices({ text: "Salope", sightDown: true });
        const verdict = await moderateImage(buffer);
        expect(verdict.flagged).toBe(true);
        expect(verdict.reason).toBe("text");
    });

    it("compte les appels à chaque service (quota)", async () => {
        mockServices({ text: "bonjour la mer" });
        const verdict = await moderateImage(buffer);
        expect(verdict.ops).toEqual({ ocr: 1, openai: 1, sightengine: 1 });
    });
});