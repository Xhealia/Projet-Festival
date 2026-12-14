import { useCallback, useEffect, useState } from 'react';
import { adminLogout, adminMe, adminPending, AuthError } from '../../api.js';
import AdminLogin from './AdminLogin.jsx';
import PendingTab from './PendingTab.jsx';
import DrawingsTab from './DrawingsTab.jsx';
import StatsTab from './StatsTab.jsx';

const TABS = [
    ['pending', 'À valider'],
    ['drawings', 'Aquarium'],
    ['stats', 'Stats'],
];

export default function AdminPage() {
    const [session, setSession] = useState({ loading: true, configured: true, user: null });
    const [tab, setTab] = useState('pending');
    const [pending, setPending] = useState([]);

    // Au chargement : sommes-nous déjà connectés ?
    useEffect(() => {
        adminMe()
            .then((me) => setSession({ loading: false, ...me }))
            .catch(() => setSession({ loading: false, configured: true, user: null }));
    }, []);

    const authLost = useCallback(() => setSession((s) => ({ ...s, user: null })), []);

    const loadPending = useCallback(async () => {
        try {
            setPending(await adminPending());
        } catch (err) {
            if (err instanceof AuthError) authLost();
        }
    }, [authLost]);

    // Une fois connecté, on surveille la file d'attente
    const loggedIn = Boolean(session.user);
    useEffect(() => {
        if (!loggedIn) return undefined;
        let active = true;
        const tick = () =>
            adminPending()
                .then((list) => active && setPending(list))
                .catch((err) => active && err instanceof AuthError && authLost());
        tick();
        const timer = setInterval(tick, 8000);
        return () => {
            active = false;
            clearInterval(timer);
        };
    }, [loggedIn, authLost]);

    const logout = async () => {
        await adminLogout().catch(() => { });
        setPending([]);
        setSession((s) => ({ ...s, user: null }));
    };

    if (session.loading) return <main className='admin'><p>Chargement...</p></main>;

    if (!session.user) {
        return (
            <main className='admin'>
                <AdminLogin
                    configured={session.configured}
                    onLogin={(user) => setSession({ loading: false, configured: true, user })}
                />
            </main>
        );
    }

    return (
        <main className='admin'>
            <header className='admin-head'>
                <h1>Administration</h1>
                <span>Connecté : {session.user}</span>
                <button type='button' onClick={logout}>
                    Se déconnecter
                </button>
            </header>

            <nav className='tabs' role='tablist'>
                {TABS.map(([key, label]) => (
                    <button
                        key={key}
                        type='button'
                        role='tab'
                        aria-selected={tab === key}
                        className={tab === key ? 'active' : ''}
                        onClick={() => setTab(key)}
                    >
                        {label}
                        {key === 'pending' && pending.length > 0 && (
                            <span className='badge'>{pending.length}</span>
                        )}
                    </button>
                ))}
            </nav>

            {tab === 'pending' && (
                <PendingTab pending={pending} onChange={loadPending} onAuthLost={authLost} />
            )}
            {tab === 'drawings' && <DrawingsTab onAuthLost={authLost} />}
            {tab === 'stats' && <StatsTab onAuthLost={authLost} />}
        </main>
    );
}
