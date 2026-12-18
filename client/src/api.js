export async function submitDrawing(blob) {
  const fd = new FormData();
  fd.append("image", blob, "drawing.png");
  const res = await fetch("/api/drawings", { method: "POST", body: fd });
  const data = await res.json().catch(() => ({}));
  return { httpStatus: res.status, ...data };
}

export async function listDrawings() {
  const res = await fetch("/api/drawings");
  if (!res.ok) throw new Error("Liste indisponible");
  return res.json();
}

// ----- Administration (le cookie de session part tout seul) -----

export class AuthError extends Error { }

async function adminFetch(path, options = {}) {
  const res = await fetch(`/api/admin${path}`, {
    credentials: "same-origin",
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== "/login") throw new AuthError("Session expirée");
  if (!res.ok) {
    const err = new Error(data.error || "Erreur");
    err.status = res.status;
    throw err;
  }
  return data;
}

export const adminMe = () => adminFetch("/me");
export const adminLogin = (user, password) =>
  adminFetch("/login", { method: "POST", body: JSON.stringify({ user, password }) });
export const adminLogout = () => adminFetch("/logout", { method: "POST" });
export const adminPending = () => adminFetch("/pending");
export const adminApprove = (id) => adminFetch(`/pending/${id}/approve`, { method: "POST" });
export const adminReject = (id) => adminFetch(`/pending/${id}/reject`, { method: "POST" });
export const adminDrawings = () => adminFetch("/drawings");
export const adminDelete = (id) => adminFetch(`/drawings/${id}`, { method: "DELETE" });
export const adminClear = () => adminFetch("/drawings", { method: "DELETE" });
export const adminStats = () => adminFetch("/stats");
