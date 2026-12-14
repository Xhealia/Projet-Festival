import { useEffect, useRef } from "react";

// Fenêtre de confirmation. Par défaut : confirmation avant l"envoi d"un dessin.
export default function ConfirmDialog({
    open,
    onCancel,
    onConfirm,
    title = "Envoyer ce dessin ?",
    confirmLabel = "Envoyer",
    cancelLabel = "Continuer à dessiner", children,
}) {
    const ref = useRef(null);

    useEffect(() => {
        const dialog = ref.current;
        if (open && !dialog.open) dialog.showModal();
        if (!open && dialog.open) dialog.close();
    }, [open]);

    return (
        <dialog
            ref={ref}
            className="modal"
            aria-labelledby="confirm-title"
            onCancel={(e) => {
                e.preventDefault();
                onCancel();
            }}
        >
            <h2 id="confirm-title">{title}</h2>
            {children ?? (
                <p>
                    En validant, vous <strong>ne pourrez plus modifier</strong> votre dessin. Il sera
                    vérifié automatiquement, puis il rejoindra l’aquarium.
                </p>
            )}
            <div className="modal-actions">
                <button type="button" onClick={onCancel}>
                    {cancelLabel}
                </button>
                <button type="button" className="primary" onClick={onConfirm}>
                    {confirmLabel}
                </button>
            </div>
        </dialog>
    );
}