/**
 * Auth contra Keycloak (vía backend /api/v1/auth).
 *   - login(email, password)  -> true | 'notRegister' | undefined (credenciales inválidas)
 *   - logout()                -> void
 *   - getToken()              -> access token vigente (lo renueva si está por expirar) o null
 * Cada cambio de sesión emite el evento `auth-change` en window (lo escucha authContext).
 */
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
const API_URL = API_BASE.replace(/\/api$/, '/api/v1');

const postJSON = (path, body) =>
  fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

const avisar = () => window.dispatchEvent(new Event('auth-change'));

function saveTokens({ access_token, refresh_token }) {
  localStorage.setItem('authToken', access_token);
  localStorage.setItem('refreshToken', refresh_token);
}

function clearTokens() {
  localStorage.removeItem('authToken');
  localStorage.removeItem('refreshToken');
}

const expira = (token) => JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000;

let renovando = null;
export async function getToken() {
  const token = localStorage.getItem('authToken');
  if (!token) return null;
  try {
    if (expira(token) - Date.now() > 30_000) return token;
  } catch {
    clearTokens();
    return null;
  }
  // Una sola renovación a la vez aunque varias peticiones la pidan
  renovando ??= (async () => {
    const res = await postJSON('/auth/refresh', { refresh_token: localStorage.getItem('refreshToken') });
    if (!res.ok) {
      clearTokens();
      avisar();
      return null;
    }
    const { data } = await res.json();
    saveTokens(data);
    return data.access_token;
  })().finally(() => { renovando = null; });
  return renovando;
}

export async function login(email, password) {
  let res;
  try {
    res = await postJSON('/auth/login', { email, password });
  } catch {
    throw new Error('No se pudo conectar con el servidor');
  }
  const body = await res.json().catch(() => ({}));
  if (res.status === 401) return undefined;
  // 403: la cuenta existe en Keycloak pero no puede entrar. Se distingue el
  // empleado desactivado del no vinculado para mostrar el mensaje correcto (M4).
  if (res.status === 403) return body?.error?.code === 'EMPLEADO_DESACTIVADO' ? 'desactivado' : 'notRegister';
  if (!res.ok) throw new Error(body?.error?.message || 'No se pudo iniciar sesión');

  saveTokens(body.data.session);
  avisar();
  return true;
}

export async function logout() {
  const refresh_token = localStorage.getItem('refreshToken');
  clearTokens();
  avisar();
  if (refresh_token) await postJSON('/auth/logout', { refresh_token }).catch(() => {});
}
