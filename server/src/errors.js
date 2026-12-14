// Un service externe (OCR, OpenAI, Sightengine) ne répond pas ou a refusé
// la demande (panne, quota épuisé, clé invalide...).
export class ModerationUnavailableError extends Error {
    constructor(service, detail = "") {
        super(`${service} indisponible${detail ? ` (${detail})` : ""}`);
        this.name = "ModerationUnavailableError";
        this.service = service; // "ocr" | "openai" | "sightengine"
    }
}
