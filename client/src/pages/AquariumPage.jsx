import { useEffect, useRef, useState } from "react";
import Aquarium from "../components/Aquarium.jsx";
import { listDrawings } from "../api.js";
import { mergeItems } from "../mergeItems.js";

const REFRESH_MS = 4000;
const LEAVE_MS = 1500;

export default function AquariumPage() {
    const [items, setItems] = useState([]);
    const firstLoad = useRef(true);

    useEffect(() => {
        let active = true;
        const timers = [];
        const load = () =>
            listDrawings()
                .then((list) => {
                    if (!active) return;
                    const first = firstLoad.current;
                    firstLoad.current = false;
                    setItems((prev) => mergeItems(prev, list, first));
                    // On retire du DOM ceux qui ont fini de disparaître
                    timers.push(
                        setTimeout(() => {
                            if (active) setItems((prev) => prev.filter((i) => !i.leaving));
                        }, LEAVE_MS)
                    );
                })
                .catch(() => {
                    // Pas de texte sur cette page : on réessaie simplement au prochain tour
                });
        load();
        const timer = setInterval(load, REFRESH_MS);
        return () => {
            active = false;
            clearInterval(timer);
            timers.forEach(clearTimeout);
        };
    }, []);


    return (
        <main className="aquarium-screen">
            <div className="sea-rays" aria-hidden="true" />
            <div className="sea-bubbles" aria-hidden="true" />
            <div className="seabed" aria-hidden="true" />
            <Aquarium items={items} />
            
        </main>
    );
}