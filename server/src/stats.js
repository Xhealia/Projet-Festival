const TZ = "Europe/Paris";

const dayOf = (date) => date.toLocaleDateString("sv-SE", { timeZone: TZ }); // AAAA-MM-JJ
const OUTCOMES = ["accepted", "rejected", "pending"];

// Nombre d'opérations Sightengine déjà utilisées aujourd'hui (heure de Paris)
export function sightengineOpsToday(events, now = new Date()) {
    const today = dayOf(now);
    let ops = 0;
    for (const e of events) {
        if (OUTCOMES.includes(e.type) && dayOf(new Date(e.t)) === today) {
            // 1 appel Sightengine = 2 opérations (2 modèles)
            ops += (e.ops?.sightengine ?? 0) * 2;
        }
    }
    return ops;
}

// Transforme le journal en chiffres pour la page "Stats".
export function computeStats(events, { now = new Date(), pendingNow = 0, limit = 500 } = {}) {
    const c = {
        accepted: 0,
        rejectedText: 0,
        rejectedImage: 0,
        pending: 0,
        manualAccepted: 0,
        manualRejected: 0,
        deletedByAdmin: 0,
        cleared: 0,
        pruned: 0,
    };
    const outages = { ocr: 0, openai: 0, sightengine: 0 };
    let msTotal = 0;
    let msCount = 0;
    const perHour = Array.from({ length: 24 }, (_, i) => {
        const d = new Date(now.getTime() - (23 - i) * 3600e3);
        const hour = d.toLocaleTimeString("fr-FR", { timeZone: TZ, hour: "2-digit", hour12: false });
        return { label: `${hour.slice(0, 2)}h`, count: 0 };
    });

    for (const e of events) {
        switch (e.type) {
            case "accepted":
                c.accepted++;
                break;
            case "rejected":
                if (e.reason === "text") c.rejectedText++;
                else c.rejectedImage++;
                break;
            case "pending":
                c.pending++;
                break;
            case "manual_accepted":
                c.manualAccepted++;
                break;
            case "manual_rejected":
                c.manualRejected++;
                break;
            case "deleted":
                c.deletedByAdmin++;
                break;
            case "cleared":
                c.cleared += e.count ?? 0;
                break;
            case "pruned":
                c.pruned += e.count ?? 0;
                break;
            default:
                break;
        }
        if (OUTCOMES.includes(e.type)) {
            if (typeof e.ms === "number") {
                msTotal += e.ms;
                msCount++;
            }
            for (const s of e.down ?? []) if (s in outages) outages[s]++;
            const hoursAgo = Math.floor((now.getTime() - new Date(e.t).getTime()) / 3600e3);
            if (hoursAgo >= 0 && hoursAgo < 24) perHour[23 - hoursAgo].count++;
        }
    }

    const submissions = c.accepted + c.rejectedText + c.rejectedImage + c.pending;
    const rate = (n) => (submissions ? Math.round((n / submissions) * 100) : 0);
    const used = sightengineOpsToday(events, now);

    return {
        submissions,
        ...c,
        removedByModeration: c.rejectedText + c.rejectedImage + c.manualRejected,
        acceptanceRate: rate(c.accepted + c.manualAccepted),
        refusalRate: rate(c.rejectedText + c.rejectedImage + c.manualRejected),
        manualRate: rate(c.pending),
        avgModerationMs: msCount ? Math.round(msTotal / msCount) : 0,
        pendingNow,
        perHour,
        outages,
        sightengine: { used, limit, percent: Math.min(100, Math.round((used / limit) * 100)) },
    };
}
