import { useEffect, useState } from 'react';
import Aquarium from '../components/Aquarium.jsx';
import { listDrawings } from '../api.js';

export default function AquariumPage() {
    const [drawings, setDrawings] = useState([]);
    const [state, setState] = useState('loading');
    useEffect(() => {
        listDrawings()
            .then((list) => {
                setDrawings(list);
                setState('ready');
            })
            .catch(() => setState('error'));
    }, []);
    return (
        <section className='aquarium-page'>
            <h1>L’aquarium</h1>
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
