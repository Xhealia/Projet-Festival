import { useEffect, useRef, useState } from 'react';
import { whiteToAlpha } from '../whiteToAlpha.js';

// Cherche le rectangle qui contient le dessin (les pixels non transparents)
function contentBox(data, width, height) {
    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            if (data[(y * width + x) * 4 + 3] > 12) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
            }
        }
    }
    if (maxX < 0) return null; // dessin vide
    return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

// Affiche un dessin sans son fond blanc, recadré sur le dessin lui-même.
// Sans `width`, l'image remplit son conteneur.
export default function TransparentImage({ url, alt, width, onReady }) {
    const [src, setSrc] = useState(null);
    const ready = useRef(onReady);

    useEffect(() => {
        ready.current = onReady;
    });

    useEffect(() => {
        let active = true;
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth;
            canvas.height = img.naturalHeight;
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            ctx.drawImage(img, 0, 0);
            const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
            whiteToAlpha(pixels.data);
            ctx.putImageData(pixels, 0, 0);

            // Recadrage avec une petite marge
            const box = contentBox(pixels.data, canvas.width, canvas.height);
            let out = canvas;
            if (box) {
                const m = Math.round(Math.max(box.w, box.h) * 0.03);
                const x = Math.max(0, box.x - m);
                const y = Math.max(0, box.y - m);
                const w = Math.min(canvas.width - x, box.w + 2 * m);
                const h = Math.min(canvas.height - y, box.h + 2 * m);
                out = document.createElement('canvas');
                out.width = w;
                out.height = h;
                out.getContext('2d').drawImage(canvas, x, y, w, h, 0, 0, w, h);
            }
            if (active) {
                setSrc(out.toDataURL('image/png'));
                ready.current?.(out.width, out.height);
            }
        };
        // En cas de problème, on affiche le dessin tel quel
        img.onerror = () => {
            if (active) {
                setSrc(url);
                ready.current?.(4, 3);
            }
        };
        img.src = url;
        return () => {
            active = false;
        };
    }, [url]);

    if (!src) return null;
    const style = width ? { width } : { width: '100%', height: '100%' };
    return <img src={src} alt={alt} style={style} draggable={false} />;
}
