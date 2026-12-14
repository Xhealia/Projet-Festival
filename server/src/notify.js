// Envoie un message à un salon Discord (ou à tout service qui accepte un
// webhook). Deux salons : "alerts" (refus, pannes...) et "drawings"
// (dessins acceptés). Un salon sans URL configurée est simplement ignoré.
const CHANNELS = {
    alerts: "WEBHOOK_ALERTS_URL",
    drawings: "WEBHOOK_DRAWINGS_URL",
};

const lastSent = new Map();

function heure() {
    return new Date().toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris" });
}

// channel    : "alerts" ou "drawings"
// type       : nom de l'événement ("rejected", "unavailable"...)
// message    : texte affiché dans Discord
// throttleMs : délai minimum entre deux messages du même type
// image      : (facultatif) Buffer PNG à joindre au message
// mentionRole: true pour "taguer" le rôle Discord des admins (DISCORD_ADMIN_ROLE_ID)
// La promesse renvoyée ne rejette jamais : une panne du webhook ne doit
// pas faire échouer la réponse au visiteur.
export async function notify(channel, type, message, { throttleMs = 0, image, mentionRole = false } = {}) {
    const url = process.env[CHANNELS[channel]];
    if (!url) return;

    if (throttleMs > 0) {
        const key = `${channel}:${type}`;
        const last = lastSent.get(key) ?? 0;
        if (Date.now() - last < throttleMs) return;
        lastSent.set(key, Date.now());
    }

    // Pour notifier un rôle, il faut son identifiant dans le texte ET l'autoriser
    const roleId = mentionRole ? process.env.DISCORD_ADMIN_ROLE_ID : "";
    const text = `[${heure()}] ${message}`;
    const payload = roleId
        ? { content: `<@&${roleId}> ${text}`, allowed_mentions: { roles: [roleId] } }
        : { content: text };
    let options;
    if (image) {
        // Message avec une image jointe : envoi "multipart"
        const form = new FormData();
        form.append("payload_json", JSON.stringify(payload));
        form.append("files[0]", new Blob([image], { type: "image/png" }), "dessin.png");
        options = { method: "POST", body: form };
    } else {
        options = {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        };
    }

    try {
        const res = await fetch(url, { ...options, signal: AbortSignal.timeout(3000) });
        if (!res.ok) console.error(`Webhook ${channel} refusé (${res.status})`);
    } catch (err) {
        console.error(`Webhook ${channel} impossible :`, err.message);
    }
}