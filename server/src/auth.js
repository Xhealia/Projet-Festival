import crypto from "node:crypto";

// ---------- Mots de passe (scrypt, intégré à Node : aucune dépendance) ----------
// Format stocké : scrypt:<sel>:<empreinte>   (pas de "$", pour Docker Compose)

export function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString("hex");
    const hash = crypto.scryptSync(password, salt, 64).toString("hex");
    return `scrypt:${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
    const [kind, salt, hash] = String(stored ?? "").split(":");
    if (kind !== "scrypt" || !salt || !hash) return false;
    const expected = Buffer.from(hash, "hex");
    const actual = crypto.scryptSync(String(password), salt, expected.length);
    return crypto.timingSafeEqual(actual, expected);
}

// Compare deux textes sans révéler (par le temps) où ils diffèrent
export function safeEqual(a, b) {
    const ha = crypto.createHash("sha256").update(String(a)).digest();
    const hb = crypto.createHash("sha256").update(String(b)).digest();
    return crypto.timingSafeEqual(ha, hb);
}

// Contenu : <données en base64url>.<signature HMAC-SHA256>

const sign = (data, secret) => crypto.createHmac("sha256", secret).update(data).digest("base64url");

export function createSession(user, secret, ttlMs, now = Date.now()) {
    const data = Buffer.from(JSON.stringify({ u: user, exp: now + ttlMs })).toString("base64url");
    return `${data}.${sign(data, secret)}`;
}

// Renvoie le nom d'utilisateur si le cookie est valide et non expiré, sinon null
export function readSession(token, secret, now = Date.now()) {
    if (!token || !secret) return null;
    const [data, signature] = String(token).split(".");
    if (!data || !signature) return null;
    const expected = sign(data, secret);
    if (signature.length !== expected.length) return null;
    if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
    try {
        const { u, exp } = JSON.parse(Buffer.from(data, "base64url").toString());
        return exp > now ? u : null;
    } catch {
        return null;
    }
}

export function parseCookies(header = "") {
    const out = {};
    for (const part of header.split(";")) {
        const i = part.indexOf("=");
        if (i < 0) continue;
        out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
    }
    return out;
}

export function createLimiter({ max = 5, windowMs = 15 * 60 * 1000, globalMax = 30 } = {}) {
    const failures = new Map(); // ip -> [dates des échecs]
    const recent = (list, now) => (list ?? []).filter((t) => now - t < windowMs);
    return {
        blocked(ip, now = Date.now()) {
            const total = [...failures.values()].reduce((n, l) => n + recent(l, now).length, 0);
            return recent(failures.get(ip), now).length >= max || total >= globalMax;
        },
        fail(ip, now = Date.now()) {
            failures.set(ip, [...recent(failures.get(ip), now), now]);
        },
        reset(ip) {
            failures.delete(ip);
        },
    };
}