// Mouvement des créatures de l'aquarium : déplacement et rebonds.
// Une créature : { x, y, w, h, vx, vy } (x, y = coin haut gauche, en pixels).

// Petit générateur pseudo-aléatoire : même identifiant, même résultat
function seeded(id) {
    let h = 1779033703;
    for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 3432918353);
    let s = h >>> 0;
    return () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// Taille, position et vitesse de départ d'une créature
export function spawnFish(id, W, H) {
    const rnd = seeded(id);
    const w = Math.min(W, H) * (0.14 + rnd() * 0.12);
    const h = w * 0.65;
    const speed = Math.max(W, H) * (0.04 + rnd() * 0.06); // pixels par seconde
    const dir = rnd() < 0.5 ? -1 : 1;
    return {
        w,
        h,
        x: rnd() * Math.max(1, W - w),
        y: rnd() * Math.max(1, H - h),
        vx: dir * speed,
        vy: (rnd() - 0.5) * speed * 0.5,
        phase: rnd() * Math.PI * 2, // décalage du léger balancement
    };
}

// Avance la créature de dt secondes et la fait rebondir sur les bords
export function stepFish(f, dt, W, H) {
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    if (f.x < 0) {
        f.x = 0;
        f.vx = Math.abs(f.vx);
    } else if (f.x + f.w > W) {
        f.x = Math.max(0, W - f.w);
        f.vx = -Math.abs(f.vx);
    }
    if (f.y < 0) {
        f.y = 0;
        f.vy = Math.abs(f.vy);
    } else if (f.y + f.h > H) {
        f.y = Math.max(0, H - f.h);
        f.vy = -Math.abs(f.vy);
    }
    return f;
}

// 1 : regarde vers la droite (image telle quelle), -1 : retournée
export function facing(f) {
    return f.vx >= 0 ? 1 : -1;
}

// Courbe douce (départ et arrivée en douceur), p entre 0 et 1
export function easeInOut(p) {
    const t = Math.min(1, Math.max(0, p));
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}
