const OPENAI_URL = "https://api.openai.com/v1/moderations";

// Petite liste de secours, vérifiée avant l'appel à l'API 
const BLOCKED_WORDS = new Set([
    "connard", "connasse", "salope", "pute", "putain", "merde", "fdp", "ntm",
    "nazi", "hitler", "bite", "couille", "couilles", "bordel","pd","pedale",
]);
const BLOCKED_PREFIXES = ["encul", "nique", "enfoir"];

function normalize(text) {
    return text
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
}

export function hasBlockedWord(text) {
    const words = normalize(text).split(/[^a-z]+/).filter(Boolean);
    return words.some(
        (w) => BLOCKED_WORDS.has(w) || BLOCKED_PREFIXES.some((p) =>
            w.startsWith(p))
    );
}

// Vérifie le texte avec l'API Moderation d'OpenAI
export async function moderateText(text) {
    const res = await fetch(OPENAI_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({ model: "omni-moderation-latest", input: text }),
    });
    if (!res.ok) throw new Error(`Modération du texte indisponible
(${res.status})`);
    const data = await res.json();
    const result = data.results?.[0];
    if (!result) throw new Error("Réponse de modération du texte invalide");
    return { flagged: Boolean(result.flagged) };
}
