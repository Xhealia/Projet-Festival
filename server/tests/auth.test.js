import { describe, it, expect } from "vitest";
import {
    createLimiter,
    createSession,
    hashPassword,
    parseCookies,
    readSession,
    verifyPassword,
} from "../src/auth.js";

describe("mots de passe", () => {
    it("accepte le bon mot de passe et refuse les autres", () => {
        const stored = hashPassword("un-mot-de-passe-solide");
        expect(verifyPassword("un-mot-de-passe-solide", stored)).toBe(true);
        expect(verifyPassword("autre-chose", stored)).toBe(false);
    });

    it("n'écrit pas le mot de passe en clair et ne contient pas de $", () => {
        const stored = hashPassword("un-mot-de-passe-solide");
        expect(stored.includes("solide")).toBe(false);
        expect(stored.includes("$")).toBe(false);
    });

    it("refuse un hash absent ou mal formé", () => {
        expect(verifyPassword("x", undefined)).toBe(false);
        expect(verifyPassword("x", "n-importe-quoi")).toBe(false);
    });
});

describe("session signée", () => {
    const secret = "secret-de-test";

    it("relit un cookie valide", () => {
        const token = createSession("admin", secret, 1000, 5000);
        expect(readSession(token, secret, 5500)).toBe("admin");
    });

    it("refuse un cookie expiré", () => {
        const token = createSession("admin", secret, 1000, 5000);
        expect(readSession(token, secret, 7000)).toBe(null);
    });

    it("refuse un cookie modifié ou signé avec un autre secret", () => {
        const token = createSession("admin", secret, 100000);
        const [data, sig] = token.split(".");
        const fake = Buffer.from(JSON.stringify({ u: "pirate", exp: Date.now() + 1e9 })).toString("base64url");
        expect(readSession(`${fake}.${sig}`, secret)).toBe(null);
        expect(readSession(`${data}.${sig}`, "autre-secret")).toBe(null);
        expect(readSession("n-importe-quoi", secret)).toBe(null);
        expect(readSession("", secret)).toBe(null);
    });
});

describe("cookies et limiteur", () => {
    it("lit l'en-tête Cookie", () => {
        expect(parseCookies("a=1; session=abc.def; b=2").session).toBe("abc.def");
        expect(parseCookies(undefined)).toEqual({});
    });

    it("bloque après 5 échecs puis libère avec le temps", () => {
        const limiter = createLimiter({ max: 5, windowMs: 1000 });
        for (let i = 0; i < 5; i++) limiter.fail("1.2.3.4", 100);
        expect(limiter.blocked("1.2.3.4", 200)).toBe(true);
        expect(limiter.blocked("5.6.7.8", 200)).toBe(false);
        expect(limiter.blocked("1.2.3.4", 2000)).toBe(false);
    });
});
