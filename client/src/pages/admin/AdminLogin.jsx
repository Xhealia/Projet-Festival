import { useState } from "react";
import { adminLogin } from "../../api.js";

export default function AdminLogin({ configured, onLogin }) {
    const [user, setUser] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    const submit = async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
            const res = await adminLogin(user, password);
            onLogin(res.user);
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <form className="admin-login" onSubmit={submit}>
            <h1>Administration</h1>
            {!configured && (
                <p className="message error">
                    L’administration n’est pas configurée sur le serveur (voir le README).
                </p>
            )}
            <label>
                Identifiant
                <input
                    value={user}
                    onChange={(e) => setUser(e.target.value)}
                    autoComplete="username"
                    required
                />
            </label>
            <label>
                Mot de passe
                <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                />
            </label>
            {error && (
                <p role="alert" className="message error">
                    {error}
                </p>
            )}
            <button type="submit" className="primary" disabled={busy || !configured}>
                Se connecter
            </button>
        </form>
    );
}