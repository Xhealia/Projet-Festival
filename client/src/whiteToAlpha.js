// Rend le fond blanc d'un dessin transparent ("color to alpha").
// `data` est le tableau RGBA d'un ImageData : il est modifié sur place.
export function whiteToAlpha(data) {
    for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        // Plus un pixel est éloigné du blanc, plus il est opaque
        const alpha = Math.max(255 - r, 255 - g, 255 - b);
        if (alpha === 0) {
            data[i + 3] = 0;
            continue;
        }
        // On retire la part de blanc de la couleur pour garder des teintes fidèles
        data[i] = 255 - ((255 - r) * 255) / alpha;
        data[i + 1] = 255 - ((255 - g) * 255) / alpha;
        data[i + 2] = 255 - ((255 - b) * 255) / alpha;
        data[i + 3] = (alpha * data[i + 3]) / 255;
    }
    return data;
}