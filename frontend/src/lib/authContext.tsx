import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { getToken } from "../service/user.service";
import { authAPI } from "../service/api";

type Perfil = {
  id_empleado?: string;
  rol?: string;
  nombres?: string;
  apellidos?: string;
  [k: string]: unknown;
} | null;

type AuthState = {
  user: Perfil;
  rol: string | null;
  loading: boolean;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthState>({
  user: null,
  rol: null,
  loading: true,
  refresh: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Perfil>(null);
  const [rol, setRol] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const cargarPerfil = useCallback(async () => {
    setLoading(true);
    try {
      if (!(await getToken())) {
        setUser(null);
        setRol(null);
        return;
      }
      const { data } = await authAPI.profile();
      const perfil = (data?.data ?? null) as Perfil;
      setUser(perfil);
      setRol(perfil?.rol ?? null);
    } catch {
      setUser(null);
      setRol(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargarPerfil();
    // login/logout/refresh fallido emiten `auth-change` (ver user.service)
    window.addEventListener("auth-change", cargarPerfil);
    return () => window.removeEventListener("auth-change", cargarPerfil);
  }, [cargarPerfil]);

  return (
    <AuthContext.Provider value={{ user, rol, loading, refresh: cargarPerfil }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
