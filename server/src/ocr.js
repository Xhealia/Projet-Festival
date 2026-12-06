const OCR_URL = "https://api.ocr.space/parse/image";
const MAX_BYTES = 1024 * 1024; // limite de l'offre gratuite OCR.space : 1 Mo

// Lit le texte écrit sur le dessin. Renvoie "" s'il n'y a pas de texte.
export async function readText(buffer) {
    if (buffer.length > MAX_BYTES) {
        throw new Error("Image trop lourde pour l'OCR (1 Mo maximum)");
    }
    const form = new FormData();
    form.append("file", new Blob([buffer], { type: "image/png" }),
        "drawing.png");
    form.append("language", "fre");
    form.append("scale", "true");
    const res = await fetch(OCR_URL, {
        method: "POST",
        headers: { apikey: process.env.OCRSPACE_KEY },
        body: form,
    });
    if (!res.ok) throw new Error(`OCR indisponible (${res.status})`);

    const data = await res.json();
    if (data.IsErroredOnProcessing) {
        throw new Error(`OCR en erreur : ${[].concat(data.ErrorMessage ??
            "").join(" ")}`);
    }
    return (data.ParsedResults ?? [])
        .map((r) => r.ParsedText ?? "")
        .join(" ")
        .trim();
}
