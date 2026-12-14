import { useCallback, useEffect, useState } from "react";

// Mode kiosque : écran qui reste allumé + bouton plein écran.
export function useKiosk() {
    const [isFullscreen, setIsFullscreen] = useState(false);

    // Empêche la mise en veille tant que la page est visible
    useEffect(() => {
        let lock = null;
        const acquire = async () => {
            try {
                if ("wakeLock" in navigator && document.visibilityState === "visible") {
                    lock = await navigator.wakeLock.request("screen");
                }
            } catch {
                // Non supporté ou refusé : ce n"est pas grave
            }
        };
        const onVisible = () => {
            if (document.visibilityState === "visible") acquire();
        };
        acquire();
        document.addEventListener("visibilitychange", onVisible);
        return () => {
            document.removeEventListener("visibilitychange", onVisible);
            lock?.release?.().catch(() => { });
        };
    }, []);

    useEffect(() => {
        const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
        document.addEventListener("fullscreenchange", onChange);
        return () => document.removeEventListener("fullscreenchange", onChange);
    }, []);

    const toggleFullscreen = useCallback(async () => {
        try {
            if (document.fullscreenElement) await document.exitFullscreen();
            else await document.documentElement.requestFullscreen();
        } catch {
            // Refusé par le navigateur : on ne fait rien
        }
    }, []);

    // Safari sur iPhone ne propose pas le plein écran pour une page web
    const supported =
        typeof document !== "undefined" && Boolean(document.documentElement.requestFullscreen);

    return { isFullscreen, toggleFullscreen, supported };
}