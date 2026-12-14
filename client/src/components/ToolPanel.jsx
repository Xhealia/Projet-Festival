export default function ToolPanel({ tool, onToolChange, size,
                                    onSizeChange, onUndo, onRedo,
                                    onClear, canUndo, canRedo, disabled }) {
    return (
        <div className="tools" role="group" aria-label="Outils de dessin">
            <button type="button" aria-pressed={tool === "pen"} onClick={() => onToolChange("pen")}>
                Pinceau
            </button>
            <button type="button" aria-pressed={tool === "fill"} onClick={() => onToolChange("fill")}>
                Remplir
            </button>
            <button type="button" aria-pressed={tool === "eraser"} onClick={() => onToolChange("eraser")}>
                Gomme
            </button>

            <label className="size">
                <span>Épaisseur</span>
                <input
                    type="range"
                    min="2"
                    max="40"
                    value={size}
                    onChange={(e) => onSizeChange(Number(e.target.value))}
                    disabled={tool === "fill"}
                />
            </label>

            <button type="button" onClick={onUndo} disabled={!canUndo || disabled} title="Annuler (Ctrl+Z)">
                Annuler
            </button>
            <button type="button" onClick={onRedo} disabled={!canRedo || disabled} title="Rétablir (Ctrl+Y)">
                Rétablir
            </button>
            <button type="button" onClick={onClear} disabled={disabled}>
                Tout effacer
            </button>
        </div>
    );
}
