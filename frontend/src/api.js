// Cliente de la API de Mafer. En la iteración 1 el catálogo empieza a leerse desde acá
// en lugar de `context/StoreContext.jsx`.
// En el VPS la tienda y la API comparten dominio (nginx pasa /api al backend), así que
// por defecto se usa la misma URL. VITE_API_URL solo hace falta si la API vive en otro dominio.
const BASE_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

export async function api(path, { method = 'GET', body, headers } = {}) {
  const res = await fetch(`${BASE_URL}/api${path}`, {
    method,
    credentials: 'include', // la sesión viaja en una cookie segura
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const error = new Error(data?.error ?? `HTTP ${res.status}`);
    error.status = res.status;
    error.data = data;
    throw error;
  }
  return data;
}

export const getHealth = () => api('/health');
