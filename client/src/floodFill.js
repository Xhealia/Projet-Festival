// Remplissage par "seau de peinture" 
// img : un ImageData (width, height, data). Le tableau est modifié sur place.
// Renvoie true si au moins un pixel a changé.

export function hexToRgba(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
}

export function floodFill(img, startX, startY, fill, tolerance = 48) {
    const { width, height, data } = img;
    const sx = Math.floor(startX);
    const sy = Math.floor(startY);
    if (sx < 0 || sy < 0 || sx >= width || sy >= height) return false;

    const start = (sy * width + sx) * 4;
    const target = [data[start], data[start + 1], data[start + 2], data[start + 3]];

    // Déjà de la bonne couleur : rien à faire
    if (target.every((v, k) => v === fill[k])) return false;

    const visited = new Uint8Array(width * height);
    const matches = (x, y) => {
        if (visited[y * width + x]) return false;
        const i = (y * width + x) * 4;
        return (
            Math.abs(data[i] - target[0]) <= tolerance &&
            Math.abs(data[i + 1] - target[1]) <= tolerance &&
            Math.abs(data[i + 2] - target[2]) <= tolerance &&
            Math.abs(data[i + 3] - target[3]) <= tolerance
        );
    };

    const stack = [sx, sy];
    while (stack.length) {
        const y = stack.pop();
        let x = stack.pop();
        // On remonte tout à gauche de la ligne
        while (x > 0 && matches(x - 1, y)) x--;
        let spanUp = false;
        let spanDown = false;
        // Puis on remplit vers la droite
        while (x < width && matches(x, y)) {
            const i = (y * width + x) * 4;
            data[i] = fill[0];
            data[i + 1] = fill[1];
            data[i + 2] = fill[2];
            data[i + 3] = fill[3];
            visited[y * width + x] = 1;

            if (y > 0) {
                const m = matches(x, y - 1);
                if (!spanUp && m) {
                    stack.push(x, y - 1);
                    spanUp = true;
                } else if (spanUp && !m) {
                    spanUp = false;
                }
            }
            if (y < height - 1) {
                const m = matches(x, y + 1);
                if (!spanDown && m) {
                    stack.push(x, y + 1);
                    spanDown = true;
                } else if (spanDown && !m) {
                    spanDown = false;
                }
            }
            x++;
        }
    }
    return true;
}