import { useCallback, useEffect, useRef } from "react";
import TransparentImage from "./TransparentImage.jsx";
import { easeInOut, facing, spawnFish, stepFish } from "../fishPhysics.js";

const HOLD_S = 1.4; // le nouveau dessin reste grand au centre
const MOVE_S = 2.6; // puis rejoint doucement l'aquarium
const FADE_IN_S = 0.7;
const FADE_OUT_S = 1.2;

// items : [{ id, url, isNew, leaving }]
export default function Aquarium({ items }) {
    const boxRef = useRef(null);
    const fishes = useRef(new Map()); // id -> état d'une créature
    const size = useRef({ W: 0, H: 0 });
    const reduced = useRef(false);
    const itemsRef = useRef(items);

    useEffect(() => {
        itemsRef.current = items;
    }, [items]);

    // Un élément <div> apparaît : on prépare sa créature
    const register = useCallback((id) => (el) => {
        if (!el || fishes.current.has(id)) return;
        const item = itemsRef.current.find((i) => i.id === id);
        const { W, H } = size.current;
        fishes.current.set(id, {
            el,
            phys: spawnFish(id, W || 800, H || 500),
            ready: false,
            isNew: Boolean(item?.isNew),
            born: null,
            leaveAt: null,
        });
    }, []);

    // Quand l'image est prête, on connaît sa forme : on ajuste la taille
    const onReady = useCallback((id, iw, ih) => {
        const f = fishes.current.get(id);
        if (!f) return;
        const base = f.phys.w; // plus grande dimension voulue
        const ratio = ih / iw;
        f.phys.w = ratio <= 1 ? base : base / ratio;
        f.phys.h = ratio <= 1 ? base * ratio : base;
        f.el.style.width = `${f.phys.w}px`;
        f.el.style.height = `${f.phys.h}px`;
        f.ready = true;
    }, []);

    useEffect(() => {
        reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const box = boxRef.current;
        const measure = () => {
            size.current = { W: box.clientWidth, H: box.clientHeight };
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(box);

        let last = performance.now();
        let frame = 0;
        const tick = (now) => {
            frame = requestAnimationFrame(tick);
            const dt = Math.min(0.05, (now - last) / 1000);
            last = now;
            const { W, H } = size.current;
            if (!W || !H) return;
            const speed = reduced.current ? 0.3 : 1;

            for (const [id, f] of fishes.current) {
                const item = itemsRef.current.find((i) => i.id === id);
                if (!item) {
                    fishes.current.delete(id); // retiré de la page
                    continue;
                }
                if (!f.ready) continue;
                if (f.born === null) f.born = now;
                const age = (now - f.born) / 1000;
                const p = f.phys;
                stepFish(p, dt * speed, W, H);

                if (item.leaving && f.leaveAt === null) f.leaveAt = now;

                // Position du centre, avec un léger balancement
                let cx = p.x + p.w / 2;
                let cy = p.y + p.h / 2 + Math.sin(age * 1.6 + p.phase) * Math.min(6, H * 0.01);
                let scale = 1;
                let flip = facing(p);
                let opacity = Math.min(1, age / FADE_IN_S);
                let arriving = false;

                if (f.isNew && !reduced.current) {
                    const t = age - HOLD_S;
                    const big = (Math.min(W, H) * 0.6) / Math.max(p.w, p.h);
                    const k = easeInOut(t / MOVE_S);
                    if (t < MOVE_S) {
                        arriving = true;
                        cx = W / 2 + (cx - W / 2) * k;
                        cy = H / 2 + (cy - H / 2) * k;
                        scale = big + (1 - big) * k;
                        if (t < 0) flip = 1; // grand, de face, sans retournement
                    } else {
                        f.isNew = false;
                    }
                }

                if (f.leaveAt !== null) {
                    opacity = Math.min(opacity, 1 - (now - f.leaveAt) / 1000 / FADE_OUT_S);
                }

                const e = f.el;
                e.style.opacity = String(Math.max(0, opacity));
                e.style.zIndex = arriving ? "10" : "1";
                e.style.transform = `translate(${cx - p.w / 2}px, ${cy - p.h / 2}px) scale(${flip * scale}, ${scale})`;
                e.classList.toggle("arriving", arriving);
            }
        };
        frame = requestAnimationFrame(tick);

        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
        };
    }, []);

    return (
        <div className="aquarium" ref={boxRef} aria-label="Aquarium">
            {items.map(({ id, url }) => (
                <div key={id} className="fish" ref={register(id)} style={{ opacity: 0 }}>
                    <TransparentImage url={url} alt="" onReady={(w, h) => onReady(id, w, h)} />
                </div>
            ))}
        </div>
    );
}