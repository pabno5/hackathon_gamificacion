import { useEffect, useRef, useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "../ui/button";
import { logout } from "../../service/user.service";
import { initProgressTracker, refreshProgress } from "../../lib/progressTracker";
import { startTourIfFirstLogin } from "../../lib/tourManager";
import { useAuth } from "../../lib/authContext";
import { gamificacionAPI } from "../../service/api";
import PortalNav from "./PortalNav";
import logoImage from "../../assets/logo.png";

/**
 * Shell del portal de empleados: header (logo, barra de progreso GAM-05, logout)
 * + nav por rol + <Outlet/> para la vista activa.
 *
 * Aquí también viven el init del tracker de gamificación y el arranque del
 * tour de primer login (antes en el monolito LoginPage).
 */
export default function PortalLayout() {
  const navigate = useNavigate();
  const { user, rol, loading } = useAuth();
  const [progress, setProgress] = useState(0);
  const tourLanzado = useRef(false);
  const tourTimer = useRef<ReturnType<typeof setTimeout>>();
  const [pendientes, setPendientes] = useState<string[] | null>(null);
  const [verPendientes, setVerPendientes] = useState(false);

  // Barra de progreso de gamificación (GAM-05) + badge al 100% (GAM-08)
  useEffect(() => {
    const handler = (e: Event) => {
      const pct = (e as CustomEvent)?.detail?.percent;
      if (typeof pct === "number") {
        setProgress((prev) => {
          if (pct === 100 && prev < 100 && prev > 0) {
            toast.success("🎉 ¡Completaste tu onboarding! Exploraste el 100% de tu rol.");
          }
          return pct;
        });
      }
    };
    window.addEventListener("progressTracker:update", handler as EventListener);
    return () => window.removeEventListener("progressTracker:update", handler as EventListener);
  }, []);

  // Init del tracker + tour de primer login (GAM-01), una vez con rol resuelto
  useEffect(() => {
    if (loading || !rol || tourLanzado.current) return;
    tourLanzado.current = true;
    try {
      initProgressTracker((user?.correo as string) || "guest");
    } catch { /* noop */ }
    refreshProgress();
    // Deja montar la vista antes de resaltar elementos (comportamiento del monolito).
    // Sin cleanup aquí: tras el login el perfil se recarga (loading/user cambian) y
    // un cleanup cancelaba este timer con tourLanzado ya en true → el tour no salía.
    tourTimer.current = setTimeout(() => { startTourIfFirstLogin(); }, 600);
  }, [loading, rol, user]);
  useEffect(() => () => clearTimeout(tourTimer.current), []);

  // Tooltip de la barra: misiones que faltan (se consulta al pasar el mouse)
  const mostrarPendientes = async () => {
    setVerPendientes(true);
    try {
      const { data } = await gamificacionAPI.miProgreso();
      const detalle: { nombre: string; visitada: boolean }[] = data?.data?.detalle ?? [];
      setPendientes(detalle.filter((d) => !d.visitada).map((d) => d.nombre));
    } catch {
      setPendientes(null);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-[#01EDDF]/5">
      {/* z-50 (no z-40): index.css es Tailwind precompilado del export de Figma
          y solo trae las clases del monolito original — .z-40 no existe ahí. */}
      <header className="bg-white shadow-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-20 gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <img src={logoImage} alt="Cárdenas Visión" className="h-12 w-auto shrink-0" />
            <PortalNav />
          </div>
          <div className="flex items-center gap-4">
            <div
              className="hidden sm:flex items-center gap-2"
              style={{ position: "relative" }}
              aria-label="Progreso de onboarding"
              tabIndex={0}
              onMouseEnter={mostrarPendientes}
              onMouseLeave={() => setVerPendientes(false)}
              onFocus={mostrarPendientes}
              onBlur={() => setVerPendientes(false)}
            >
              {verPendientes && (
                <div
                  role="tooltip"
                  className="bg-white text-xs text-gray-700 rounded-xl shadow-lg border border-gray-100"
                  style={{ position: "absolute", top: "calc(100% + 8px)", right: 0, width: 240, padding: 12, zIndex: 60 }}
                >
                  {pendientes === null ? (
                    "Cargando…"
                  ) : pendientes.length === 0 ? (
                    "¡Completaste todas las misiones!"
                  ) : (
                    <>
                      <p className="font-semibold mb-1">Te falta:</p>
                      <ul style={{ listStyle: "disc", paddingLeft: 16 }}>
                        {pendientes.map((n) => <li key={n}>{n}</li>)}
                      </ul>
                    </>
                  )}
                </div>
              )}
              <div className="w-32 bg-gray-100 rounded-full h-2 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#01EDDF] to-[#03D4D9] transition-all duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <span className="text-xs text-gray-500 w-9 text-right">{progress}%</span>
            </div>
            <Button variant="outline" className="rounded-full shrink-0" onClick={handleLogout}>
              Cerrar sesión
            </Button>
          </div>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Outlet />
      </main>
    </div>
  );
}
