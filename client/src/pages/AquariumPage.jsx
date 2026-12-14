import { useEffect, useRef, useState } from 'react';
import Aquarium from '../components/Aquarium.jsx';
import { listDrawings } from '../api.js';
import { useKiosk } from '../kiosk.js';
import { mergeItems } from '../mergeItems.js';

const REFRESH_MS = 4000;
const LEAVE_MS = 1500;
const HIDE_BUTTON_MS = 3000;

export default function AquariumPage() {
    const [items, setItems] = useState([]);
    const firstLoad = useRef(true);
    const [idle, setIdle] = useState(false);
    const { isFullscreen, toggleFullscreen, supported } = useKiosk();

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

    // Le bouton se cache quand personne ne touche la souris / l'écran
    useEffect(() => {
        let timer;
        const wake = () => {
            setIdle(false);
            clearTimeout(timer);
            timer = setTimeout(() => setIdle(true), HIDE_BUTTON_MS);
        };
        wake();
        window.addEventListener('pointermove', wake);
        window.addEventListener('pointerdown', wake);
        return () => {
            clearTimeout(timer);
            window.removeEventListener('pointermove', wake);
            window.removeEventListener('pointerdown', wake);
        };
    }, []);

    return (
        <main className='aquarium-screen'>
            <Aquarium items={items} />
            {supported && (
                <button
                    type='button'
                    className={`icon-btn fs-btn ${idle ? 'idle' : ''}`}
                    onClick={toggleFullscreen}
                    aria-label={isFullscreen ? 'Quitter le plein écran' : 'Plein écran'}
                >
                    ⛶
                </button>
            )}
        </main>
    );
}
