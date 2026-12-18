import { useEffect, useState } from "react";
import { adminStats, AuthError } from "../../api.js";

function Kpi({ label, value, hint }) {
    return (
        <div className="kpi">
            <div className="kpi-value">{value}</div>
            <div className="kpi-label">{label}</div>
            {hint && <div className="kpi-hint">{hint}</div>}
        </div>
    );
}

export default function StatsTab({ onAuthLost }) {
    const [stats, setStats] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        const load = () =>
            adminStats()
                .then((s) => active && setStats(s))
                .catch((err) => {
                    if (!active) return;
                    if (err instanceof AuthError) onAuthLost();
                    else setError(err.message);
                });
        load();
        const timer = setInterval(load, 15000);
        return () => {
            active = false;
            clearInterval(timer);
        };
    }, [onAuthLost]);

    if (error) return <p className="message error">{error}</p>;
    if (!stats) return <p className="empty">Chargement...</p>;

    const max = Math.max(1, ...stats.perHour.map((h) => h.count));
    const q = stats.sightengine;

    return (
        <>
            <section className="kpis">
                <Kpi label="Dessins envoyés" value={stats.submissions} />
                <Kpi label="Acceptés automatiquement" value={stats.accepted} />
                <Kpi label="Refusés (texte)" value={stats.rejectedText} />
                <Kpi label="Refusés (image)" value={stats.rejectedImage} />
                <Kpi label="Validés à la main" value={stats.manualAccepted} />
                <Kpi label="Refusés à la main" value={stats.manualRejected} />
                <Kpi
                    label="Retirés par la modération"
                    value={stats.removedByModeration}
                    hint="refus automatiques + refus à la main"
                />
                <Kpi label="En attente maintenant" value={stats.pendingNow} />
                <Kpi label="Taux d’acceptation" value={`${stats.acceptanceRate} %`} />
                <Kpi label="Taux de refus" value={`${stats.refusalRate} %`} />
                <Kpi label="Passés en validation manuelle" value={`${stats.manualRate} %`} />
                <Kpi label="Temps moyen d’analyse" value={`${(stats.avgModerationMs / 1000).toFixed(1)} s`} />
                <Kpi label="Supprimés par un admin" value={stats.deletedByAdmin} />
                <Kpi label="Retirés en vidant l’aquarium" value={stats.cleared} />
                <Kpi label="Effacés (plus de 30 dessins)" value={stats.pruned} />
            </section>

            <h2>Envois sur les 24 dernières heures</h2>
            <div className="chart" role="img" aria-label="Nombre d’envois par heure">
                {stats.perHour.map((h, i) => (
                    <div key={i} className="chart-col" title={`${h.label} : ${h.count}`}>
                        <div className="chart-bar" style={{ height: `${(h.count / max) * 100}%` }} />
                        <span className="chart-label">{i % 3 === 0 ? h.label : ""}</span>
                    </div>
                ))}
            </div>

            <h2>Services de modération</h2>
            <p>
                Quota Sightengine aujourd’hui : <strong>{q.used}</strong> / {q.limit} opérations ({q.percent} %)
            </p>
            <div className={`meter ${q.percent >= 80 ? "warn" : ""}`}>
                <div className="meter-fill" style={{ width: `${q.percent}%` }} />
            </div>
            <table className="table">
                <thead>
                    <tr>
                        <th>Service</th>
                        <th>Pannes constatées</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>OCR.space (lecture du texte)</td>
                        <td>{stats.outages.ocr}</td>
                    </tr>
                    <tr>
                        <td>OpenAI (texte)</td>
                        <td>{stats.outages.openai}</td>
                    </tr>
                    <tr>
                        <td>Sightengine (image)</td>
                        <td>{stats.outages.sightengine}</td>
                    </tr>
                </tbody>
            </table>
        </>
    );
}
