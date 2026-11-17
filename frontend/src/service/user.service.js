const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

const postJSON = (path, body) =>
  fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });

const saveTokens = ({ access_token, refresh_token }) => {
  localStorage.setItem('authToken', access_token);
  localStorage.setItem('refreshToken', refresh_token);
};

const clearTokens = () => {
  localStorage.removeItem('authToken');
  localStorage.removeItem('refreshToken');
};

// Devuelve un access token válido, renovándolo con Keycloak si está por expirar
// (equivalente a user.getIdToken() de Firebase)
export async function getToken() {
  const token = localStorage.getItem('authToken');
  if (!token) return null;

  const { exp } = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
  if (exp * 1000 - Date.now() > 30_000) return token;

  const response = await postJSON('/auth/refresh', { refresh_token: localStorage.getItem('refreshToken') });
  if (!response.ok) {
    clearTokens();
    return null;
  }
  const data = await response.json();
  saveTokens(data);
  return data.access_token;
}

export async function login(email, password) {
  try {
    const response = await postJSON('/auth/login', { email, password });
    const data = await response.json();
    if (!response.ok) {
      console.log(data.message);
      return;
    }
    saveTokens(data);

    // Llamada al endpoint del backend para obtener el perfil del usuario autenticado
    const profile = await fetch(`${API_URL}/auth/uid`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${data.access_token}`,
        "Content-Type": "application/json"
      }
    });
    const userProfile = await profile.json();

    console.log(userProfile);

    if (userProfile.code === 200 && userProfile.success) {
      return true;
    }
    if (userProfile.code === 404) {
      return 'notRegister';
    }
  } catch (error) {
    console.log(error);
  }
};

export async function logout() {
  const refresh_token = localStorage.getItem('refreshToken');
  clearTokens();
  if (refresh_token) {
    await postJSON('/auth/logout', { refresh_token });
  }
}

// Registrar persona en backend usando el token actual de Keycloak
export async function registerUser(persona) {
  try {
    const token = await getToken();
    if (!token) {
      throw new Error('No hay usuario autenticado');
    }

    const response = await fetch(`${API_URL}/auth/register`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(persona)
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data?.message || 'Error al registrar persona');
    }
    return data;
  } catch (error) {
    console.error('registerUser error:', error);
    throw error;
  }
}
