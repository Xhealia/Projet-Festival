import { useState } from 'react';
import { adminApprove, adminReject, AuthError } from '../../api.js';

const SERVICES = { ocr: 'lecture du texte (OCR)', openai: 'modération du texte (OpenAI)', sightengine: 'modération de l’image (Sightengine)' };

export default function PendingTab({ pending, onChange, onAuthLost }) {
    const [busyId, setBusyId] = useState(null);
    const [error, setError] = useState('');

    const act = async (id, action) => {
        setBusyId(id);
        setError('');
        try {
            await action(id);
            await onChange();
        } catch (err) {
            if (err instanceof AuthError) onAuthLost();
            else setError(err.message);
        } finally {
            setBusyId(null);
        }
    };

    if (pending.length === 0) {
        return <p className='empty'>Aucun dessin à valider pour le moment.</p>;
    }

    return (
        <>
            {error && <p className='message error'>{error}</p>}
            <ul className='cards'>
                {pending.map((p) => (
                    <li key={p.id} className='card'>
                        <img src={p.url} alt='Dessin à valider' className='card-img' />
                        <p className='card-info'>
                            Reçu à{' '}
                            {new Date(p.createdAt).toLocaleTimeString('fr-FR', { timeZone: 'Europe/Paris' })}
                            <br />
                            Contrôle impossible : {p.down.map((s) => SERVICES[s] ?? s).join(', ') || 'inconnu'}
                        </p>
                        <div className='card-actions'>
                            <button
                                type='button'
                                className='primary'
                                disabled={busyId === p.id}
                                onClick={() => act(p.id, adminApprove)}
                            >
                                Accepter
                            </button>
                            <button
                                type='button'
                                className='danger'
                                disabled={busyId === p.id}
                                onClick={() => act(p.id, adminReject)}
                            >
                                Refuser
                            </button>
                        </div>
                    </li>
                ))}
            </ul>
        </>
    );
}
