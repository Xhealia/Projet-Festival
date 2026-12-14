import { useEffect, useRef } from "react";
import { CREDITS } from "../credits.js";

// Fenêtre « i » : comment ça marche + qui a fait le projet.
export default function InfoDialog({ open, onClose }) {
    const ref = useRef(null);

    useEffect(() => {
        const dialog = ref.current;
        if (open && !dialog.open) dialog.showModal();
        if (!open && dialog.open) dialog.close();
    }, [open]);

    return (
        <dialog
            ref={ref}
            className="modal info-modal"
            aria-labelledby="info-title"
            onCancel={(e) => {
                e.preventDefault();
                onClose();
            }}
        >
            <h2 id="info-title">Comment ça marche ?</h2>
            <ol className="steps">
                <li>Dessine une créature ou un sous-marin avec les couleurs et les outils.</li>
                <li>Appuie sur « Envoyer » et confirme : ensuite, tu ne pourras plus le modifier.</li>
                <li>
                    Ton dessin est vérifié automatiquement (texte et image). Si la vérification est
                    impossible, un animateur le regarde.
                </li>
                <li>Une fois accepté, il apparaît en grand sur l’aquarium, puis se met à nager.</li>
            </ol>

            <h3>Ton dessin et tes données</h3>
            <p>
                Seul le dessin est conservé, sans nom ni compte. L’aquarium garde les 30 derniers
                dessins ; les plus anciens disparaissent. N’écris pas de texte ni de données
                personnelles sur ton dessin.
            </p>

            <h3>Qui a fait ce projet ?</h3>
            <p>
                <strong>{CREDITS.project}</strong>, par {CREDITS.author} ({CREDITS.year}).<br />
                {CREDITS.context}
            </p>
            <ul className="credits">
                <li>Technologies : {CREDITS.tech}</li>
                <li>Modération : {CREDITS.moderation}</li>
            </ul>

            <div className="modal-actions">
                <button type="button" className="primary" onClick={onClose}>
                    Fermer
                </button>
            </div>
        </dialog>
    );
}
