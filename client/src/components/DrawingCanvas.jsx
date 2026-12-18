import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { floodFill, hexToRgba } from "../floodFill.js";

const MAX_EXPORT = 1280; // taille maximale (en pixels) de l'image envoyée

const DrawingCanvas = forwardRef(function DrawingCanvas(
    { color, size, tool, disabled, onHistoryChange },
    ref
) {
    const wrapRef = useRef(null);
    const canvasRef = useRef(null);
    const drawing = useRef(false);
    const history = useRef({ stack: [], index: -1 });
    const callback = useRef(onHistoryChange);

    useEffect(() => {
        callback.current = onHistoryChange;
    });

    const ctx = () => canvasRef.current.getContext("2d", { willReadFrequently: true });

    const notify = () => {
        const h = history.current;
        callback.current?.({ canUndo: h.index > 0, canRedo: h.index < h.stack.length - 1 });
    };

    const fillWhite = () => {
        const c = canvasRef.current;
        ctx().fillStyle = "#ffffff";
        ctx().fillRect(0, 0, c.width, c.height);
    };

    // Photographie du canevas, pour annuler / rétablir
    const snapshot = () => {
        const c = canvasRef.current;
        const h = history.current;
        h.stack = h.stack.slice(0, h.index + 1);
        h.stack.push(ctx().getImageData(0, 0, c.width, c.height));
        // Limite la mémoire : environ 96 Mo de photos au maximum
        const max = Math.max(8, Math.min(40, Math.floor(96e6 / (c.width * c.height * 4))));
        while (h.stack.length > max) h.stack.shift();
        h.index = h.stack.length - 1;
        notify();
    };

    const restore = (index) => {
        const h = history.current;
        if (index < 0 || index >= h.stack.length) return;
        h.index = index;
        fillWhite();
        ctx().putImageData(h.stack[index], 0, 0);
        notify();
    };

    // Le canevas suit la taille de l'écran ; le dessin déjà fait est conservé 
    useEffect(() => {
        const resize = () => {
            const wrap = wrapRef.current;
            const canvas = canvasRef.current;
            if (!wrap || !canvas || drawing.current) return;
            const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
            const w = Math.max(1, Math.round(wrap.clientWidth * dpr));
            const h = Math.max(1, Math.round(wrap.clientHeight * dpr));
            if (w === canvas.width && h === canvas.height) return;

            const keep = document.createElement("canvas");
            keep.width = canvas.width;
            keep.height = canvas.height;
            if (canvas.width && canvas.height) keep.getContext("2d").drawImage(canvas, 0, 0);

            canvas.width = w;
            canvas.height = h;
            fillWhite();
            if (keep.width && keep.height) ctx().drawImage(keep, 0, 0);

            const hist = history.current;
            if (hist.index < 0) {
                snapshot();
            } else {
                hist.stack[hist.index] = ctx().getImageData(0, 0, w, h);
            }
        };
        resize();
        const observer = new ResizeObserver(resize);
        observer.observe(wrapRef.current);
        return () => observer.disconnect();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useImperativeHandle(ref, () => ({
        undo: () => restore(history.current.index - 1),
        redo: () => restore(history.current.index + 1),
        clear: () => {
            fillWhite();
            snapshot();
        },
        // Repart de zéro, sans possibilité d'annuler (après un envoi)
        reset: () => {
            fillWhite();
            history.current = { stack: [], index: -1 };
            snapshot();
        },
        isBlank: () => {
            const c = canvasRef.current;
            const { data } = ctx().getImageData(0, 0, c.width, c.height);
            for (let i = 0; i < data.length; i += 4) {
                if (data[i] !== 255 || data[i + 1] !== 255 || data[i + 2] !== 255) return false;
            }
            return true;
        },
        // Image PNG à envoyer, réduite si l'écran est très grand
        toBlob: () =>
            new Promise((resolve) => {
                const c = canvasRef.current;
                const scale = Math.min(1, MAX_EXPORT / Math.max(c.width, c.height));
                const out = document.createElement("canvas");
                out.width = Math.max(1, Math.round(c.width * scale));
                out.height = Math.max(1, Math.round(c.height * scale));
                out.getContext("2d").drawImage(c, 0, 0, out.width, out.height);
                out.toBlob(resolve, "image/png");
            }),
    }));

    const pos = (e) => {
        const c = canvasRef.current;
        const r = c.getBoundingClientRect();
        return {
            x: (e.clientX - r.left) * (c.width / r.width),
            y: (e.clientY - r.top) * (c.height / r.height),
        };
    };

    const lineWidth = () => {
        const c = canvasRef.current;
        const r = c.getBoundingClientRect();
        return size * (c.width / r.width);
    };

    const start = (e) => {
        if (disabled || !e.isPrimary) return;
        const { x, y } = pos(e);

        if (tool === "fill") {
            const c = canvasRef.current;
            const img = ctx().getImageData(0, 0, c.width, c.height);
            if (floodFill(img, x, y, hexToRgba(color))) {
                ctx().putImageData(img, 0, 0);
                snapshot();
            }
            return;
        }

        drawing.current = true;
        canvasRef.current.setPointerCapture(e.pointerId);
        const g = ctx();
        const paint = tool === "eraser" ? "#ffffff" : color;
        g.strokeStyle = paint;
        g.fillStyle = paint;
        g.lineWidth = lineWidth();
        g.lineCap = "round";
        g.lineJoin = "round";
        // Un simple appui laisse un point
        g.beginPath();
        g.arc(x, y, g.lineWidth / 2, 0, Math.PI * 2);
        g.fill();
        g.beginPath();
        g.moveTo(x, y);
    };

    const move = (e) => {
        if (!drawing.current) return;
        const { x, y } = pos(e);
        const g = ctx();
        g.lineTo(x, y);
        g.stroke();
    };

    const stop = () => {
        if (!drawing.current) return;
        drawing.current = false;
        snapshot();
    };

    return (
        <div className="canvas-wrap" ref={wrapRef}>
            <canvas
                ref={canvasRef}
                className={`canvas tool-${tool}`}
                aria-label="Zone de dessin"
                onPointerDown={start}
                onPointerMove={move}
                onPointerUp={stop}
                onPointerCancel={stop}
            />
        </div>
    );
});

export default DrawingCanvas;