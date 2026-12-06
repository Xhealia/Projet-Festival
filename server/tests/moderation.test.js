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

function mockServices({ text = "", textFlagged = false, scores = {}, ocrDown
    = false, openaiDown = false } = {}) {
    const fetchMock = vi.fn(async (url) => {
        if (url.includes(OCR)) {
            if (ocrDown) return jsonResponse({}, false, 500);
            return jsonResponse({
                IsErroredOnProcessing: false, ParsedResults: [{
                    ParsedText: text
                }]
            });
        }
        if (url.includes(OPENAI)) {
            if (openaiDown) return jsonResponse({}, false, 500);
            return jsonResponse({ results: [{ flagged: textFlagged }] });
        }
        return jsonResponse({
            status: "success", nudity: scores, offensive: {}
        });
    });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
}

const calledHosts = (fetchMock) => fetchMock.mock.calls.map(([url]) => new
    URL(url).host);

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
        const fetchMock = mockServices({
            text: "phrase douteuse", textFlagged:
                true
        });
        const verdict = await moderateImage(buffer);
        expect(verdict.flagged).toBe(true);
        expect(verdict.reason).toBe("text");
        expect(calledHosts(fetchMock)).toEqual([OCR, OPENAI]);
    });

    it("refuse un mot de la liste locale sans appeler OpenAI ni Sightengine",
        async () => {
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

    it("lève une erreur si l'OCR est en panne", async () => {
        mockServices({ ocrDown: true });
        await expect(moderateImage(buffer)).rejects.toThrow("OCR indisponible");
    });
    
    it("lève une erreur si la modération du texte est en panne", async () => {
        mockServices({ text: "bonjour", openaiDown: true });
        await expect(moderateImage(buffer)).rejects.toThrow("indisponible");
    });
});