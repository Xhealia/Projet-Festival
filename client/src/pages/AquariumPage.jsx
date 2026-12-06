import { useEffect, useState } from 'react';
import Aquarium from '../components/Aquarium.jsx';
import { listDrawings } from '../api.js';

const REFRESH_MS = 10000;

export default function AquariumPage() {
    const [drawings, setDrawings] = useState([]);
    const [state, setState] = useState('loading');

    useEffect(() => {
        let active = true;
        const load = () =>
            listDrawings()
                .then((list) => {
                    if (!active) return;
                    setDrawings(list);
                    setState('ready');
                })
                .catch(() => {
                    if (active) setState((s) => (s === 'ready' ? s : 'error'))
                });
        load();
        const timer = setInterval(load, REFRESH_MS);
        return () => {
            active = false;
            clearInterval(timer);
        }
    }, []);
    return (
        <section className='aquarium-page'>
            <h1>L’aquarium</h1>
            <p className='intro'>
                Les créatures dessinées par les visiteurs nagent ici. La page se met
                à jour toute seule.
            </p>

            {state === 'loading' && <p>Chargement...</p>}
            {state === 'error' && <p className='message error'>Impossible de
                charger les dessins.</p>}
            {state === 'ready' && drawings.length === 0 && (
                <p>L’aquarium est vide pour le moment.</p>
            )}
            {state === 'ready' && drawings.length > 0 && <Aquarium drawings=
                {drawings} />}
        </section>
    );
}
