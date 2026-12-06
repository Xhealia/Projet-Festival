import { useEffect, useState } from 'react';
import { whiteToAlpha } from '../whiteToAlpha.js';

// Affiche un dessin sans son fond blanc.
export default function TransparentImage({ url, alt, width }) {
    const [src, setSrc] = useState(null);

    useEffect(() => {
        let active = true;
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth;
            canvas.height = img.naturalHeight;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0);
            const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
            whiteToAlpha(pixels.data);
            ctx.putImageData(pixels, 0, 0);
            if (active) setSrc(canvas.toDataURL('image/png'));
        };
        // En cas de problème, on affiche le dessin tel quel
        img.onerror = () => {
            if (active) setSrc(url);
        };
        img.src = url;
        return () => {
            active = false;
        };
    }, [url]);

    if (!src) return null;
    return <img src={src} alt={alt} style={{ width }} />;
}