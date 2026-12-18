import { useCallback, useEffect, useState } from "react";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import { adminClear, adminDelete, adminDrawings, AuthError } from "../../api.js";

export default function DrawingsTab({ onAuthLost }) {
    const [list, setList] = useState(null);
    const [error, setError] = useState("");
    const [confirmClear, setConfirmClear] = useState(false);

    const load = useCallback(async () => {
        try {
            setList(await adminDrawings());
        } catch (err) {
            if (err instanceof AuthError) onAuthLost();
            else setError(err.message);
        }
    }, [onAuthLost]);

    // Premier chargement
    useEffect(() => {
        let active = true;
        adminDrawings()
            .then((l) => active && setList(l))
            .catch((err) => {
                if (!active) return;
                if (err instanceof AuthError) onAuthLost();
                else setError(err.message);
            });
        return () => {
            active = false;
        };
    }, [onAuthLost]);

    const run = async (action) => {
        setError("");
        try {
            await action();
            await load();
        } catch (err) {
            if (err instanceof AuthError) onAuthLost();
            else setError(err.message);
        }
    };

    if (!list) return <p className="empty">Chargement...</p>;

    return (
        <>
            <div className="bar">
                <span>{list.length} dessin(s) dans l’aquarium</span>
                <button
                    type="button"
                    className="danger"
                    disabled={list.length === 0}
                    onClick={() => setConfirmClear(true)}
                >
                    Vider l’aquarium
                </button>
            </div>
            {error && <p className="message error">{error}</p>}
            {list.length === 0 && <p className="empty">L’aquarium est vide.</p>}
            <ul className="cards">
                {list.map((d) => (
                    <li key={d.id} className="card">
                        <img src={d.url} alt="Dessin de l’aquarium" className="card-img" />
                        <div className="card-actions">
                            <button type="button" className="danger" onClick={() => run(() => adminDelete(d.id))}>
                                Supprimer
                            </button>
                        </div>
                    </li>
                ))}
            </ul>

            <ConfirmDialog
                open={confirmClear}
                title="Vider tout l’aquarium ?"
                confirmLabel="Tout supprimer"
                cancelLabel="Annuler"
                onCancel={() => setConfirmClear(false)}
                onConfirm={() => {
                    setConfirmClear(false);
                    run(adminClear);
                }}
            >
                <p>
                    Les {list.length} dessins seront supprimés <strong>définitivement</strong>. Cette action
                    est irréversible.
                </p>
            </ConfirmDialog>
        </>
    );
}
