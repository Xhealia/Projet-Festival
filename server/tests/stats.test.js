import { describe, it, expect } from "vitest";
import { computeStats, sightengineOpsToday } from "../src/stats.js";

const now = new Date("2026-12-11T12:00:00Z");
const ago = (hours) => new Date(now.getTime() - hours * 3600e3).toISOString();

const events = [
    { t: ago(1), type: "accepted", ms: 1000, ops: { sightengine: 1 }, down: [] },
    { t: ago(1), type: "accepted", ms: 2000, ops: { sightengine: 1 }, down: [] },
    { t: ago(2), type: "rejected", reason: "text", ms: 300, ops: { ocr: 1 }, down: [] },
    { t: ago(3), type: "rejected", reason: "image", ms: 900, ops: { sightengine: 1 }, down: [] },
    { t: ago(5), type: "pending", ms: 100, ops: { sightengine: 1 }, down: ["sightengine"] },
    { t: ago(4), type: "manual_accepted" },
    { t: ago(4), type: "manual_rejected" },
    { t: ago(4), type: "deleted" },
    { t: ago(4), type: "cleared", count: 12 },
    { t: ago(4), type: "pruned", count: 3 },
];

describe("computeStats", () => {
    const s = computeStats(events, { now, pendingNow: 2, limit: 10 });

    it("compte les envois et les refus", () => {
        expect(s.submissions).toBe(5);
        expect(s.accepted).toBe(2);
        expect(s.rejectedText).toBe(1);
        expect(s.rejectedImage).toBe(1);
        expect(s.pending).toBe(1);
        expect(s.removedByModeration).toBe(3);
    });

    it("compte les actions de l'admin", () => {
        expect(s.manualAccepted).toBe(1);
        expect(s.manualRejected).toBe(1);
        expect(s.deletedByAdmin).toBe(1);
        expect(s.cleared).toBe(12);
        expect(s.pruned).toBe(3);
    });

    it("calcule les pourcentages et le temps moyen", () => {
        expect(s.acceptanceRate).toBe(60);
        expect(s.refusalRate).toBe(60);
        expect(s.manualRate).toBe(20);
        expect(s.avgModerationMs).toBe(860);
        expect(s.pendingNow).toBe(2);
    });

    it("compte les pannes et le quota Sightengine", () => {
        expect(s.outages.sightengine).toBe(1);
        expect(s.sightengine.used).toBe(8); // 4 appels x 2 opérations
        expect(s.sightengine.percent).toBe(80);
    });

    it("répartit les envois par heure sur 24 h", () => {
        expect(s.perHour).toHaveLength(24);
        expect(s.perHour.reduce((n, h) => n + h.count, 0)).toBe(5);
        expect(s.perHour[22].count).toBe(2); // il y a 1 h
    });
});

describe("sightengineOpsToday", () => {
    it("ne compte pas la veille", () => {
        const old = [{ t: "2026-12-09T12:00:00Z", type: "accepted", ops: { sightengine: 1 } }];
        expect(sightengineOpsToday(old, now)).toBe(0);
    });
});