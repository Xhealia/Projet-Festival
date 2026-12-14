import { useCallback, useEffect, useRef, useState } from "react";
import DrawingCanvas from "../components/DrawingCanvas.jsx";
import ColorPalette from "../components/ColorPalette.jsx";
import ToolPanel from "../components/ToolPanel.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import InfoDialog from "../components/InfoDialog.jsx";
import { submitDrawing } from "../api.js";
import { useKiosk } from "../kiosk.js";

const MESSAGES = {
    loading: "Analyse de ton dessin en cours...",
    approved: "Dessin validé ! Il nage maintenant dans l'aquarium.",
    pending: "Ton dessin est en attente de validation pas un administrateur.",
    rejected: "Ce dessin n'a pas été accepté par la modération. Tu peux en dessiner un autre.",
    blank: "Dessine quelque chose avant d'envoyer.",
    error: "Une erreur est survenue, réessaie dans un instant.",
};

export default function DrawPage() {
    const canvasRef = useRef(null);
    const [color, setColor] = useState("#000000");
    const [size, setSize] = useState(8);
    const [tool, setTool] = useState("pen");
    const [status, setStatus] = useState("idle");
    const [history, setHistory] = useState({ canUndo: false, canRedo: false });
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [infoOpen, setInfoOpen] = useState(false);
    const { isFullscreen, toggleFullscreen, supported } = useKiosk();

    const busy = status === "loading";

    const undo = useCallback(() => canvasRef.current?.undo(), []);
    const redo = useCallback(() => canvasRef.current?.redo(), []);

    // Raccourcis clavier : Ctrl/Cmd + Z, Ctrl/Cmd + Y ou Ctrl/Cmd + Maj + Z
    useEffect(() => {
        const onKey = (e) => {
            if (!(e.ctrlKey || e.metaKey)) return;
            const key = e.key.toLowerCase();
            if (key === 'z' && !e.shiftKey) {
                e.preventDefault();
                undo();
            } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
                e.preventDefault();
                redo();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [undo, redo]);

    // Le message de résultat disparaît tout seul
    useEffect(() => {
        if (status === 'idle' || status === 'loading') return undefined;
        const timer = setTimeout(() => setStatus('idle'), 6000);
        return () => clearTimeout(timer);
    }, [status]);

    const askSend = () => {
        if (canvasRef.current.isBlank()) {
            setStatus('blank');
            return;
        }
        setConfirmOpen(true);
    };

    const send = async () => {
        setConfirmOpen(false);
        setStatus('loading');
        try {
            const blob = await canvasRef.current.toBlob();
            const result = await submitDrawing(blob);
            if (result.status === 'approved' || result.status === 'pending') {
                canvasRef.current.reset();
                setStatus(result.status);
            } else if (result.status === 'rejected') {
                setStatus('rejected');
            } else {
                setStatus('error');
            }
        } catch {
            setStatus('error');
        }
    };

    return (
        <main className='draw-screen'>
            <DrawingCanvas
                ref={canvasRef}
                color={color}
                size={size}
                tool={tool}
                disabled={busy}
                onHistoryChange={setHistory}
            />

            <header className='toolbar'>
                <ColorPalette
                    color={color}
                    onChange={(c) => {
                        setColor(c);
                        if (tool === 'eraser') setTool('pen');
                    }}
                />
                <ToolPanel
                    tool={tool}
                    onToolChange={setTool}
                    size={size}
                    onSizeChange={setSize}
                    onUndo={undo}
                    onRedo={redo}
                    onClear={() => canvasRef.current.clear()}
                    canUndo={history.canUndo}
                    canRedo={history.canRedo}
                    disabled={busy}
                />
                <div className='toolbar-end'>
                    <button type='button' className='primary' onClick={askSend} disabled={busy}>
                        Envoyer
                    </button>
                    {supported && (
                        <button
                            type='button'
                            className='icon-btn'
                            onClick={toggleFullscreen}
                            aria-label={isFullscreen ? 'Quitter le plein écran' : 'Plein écran'}
                            title={isFullscreen ? 'Quitter le plein écran' : 'Plein écran'}
                        >
                            ⛶
                        </button>
                    )}
                    <button
                        type='button'
                        className='icon-btn'
                        onClick={() => setInfoOpen(true)}
                        aria-label='Informations'
                        title='Informations'
                    >
                        i
                    </button>
                </div>
            </header>

            {status !== 'idle' && (
                <p role='status' className={`toast ${status}`}>
                    {MESSAGES[status]}
                </p>
            )}

            <ConfirmDialog open={confirmOpen} onCancel={() => setConfirmOpen(false)} onConfirm={send} />
            <InfoDialog open={infoOpen} onClose={() => setInfoOpen(false)} />
        </main>
    );
}