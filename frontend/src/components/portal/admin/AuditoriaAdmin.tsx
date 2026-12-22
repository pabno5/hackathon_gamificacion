import { Fragment, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "../../ui/button";
import { auditAPI } from "../../../service/api";
import useFeatureVisit from "../../../lib/useFeatureVisit";

/** Log de auditoría (ADM-07, A-06) — solo lectura, paginado + filtros. */
const utc = (local: string) => new Date(local).toISOString().slice(0, 23);

/** Campos que cambian entre datos anteriores y nuevos (o todos, en INSERT/DELETE). */
function cambios(antes: any, despues: any) {
  const claves = Array.from(new Set([...Object.keys(antes ?? {}), ...Object.keys(despues ?? {})]))
    .filter((k) => !["created_at", "updated_at"].includes(k));
  const txt = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : typeof v === "object" ? JSON.stringify(v) : String(v));
  return claves
    .map((k) => ({ campo: k, antes: txt(antes?.[k]), despues: txt(despues?.[k]) }))
    .filter((c) => !antes || !despues || c.antes !== c.despues);
}
const LIMIT = 20;
const TABLAS = ["", "personas", "citas", "empleados"];
const ACCIONES = ["", "INSERT", "UPDATE", "DELETE"];

export default function AuditoriaAdmin() {
  useFeatureVisit("A-06");

  const [rows, setRows] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [tabla, setTabla] = useState("");
  const [accion, setAccion] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [abierto, setAbierto] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const cargar = useCallback(async () => {
    setLoading(true);
    try {
      const res = await auditAPI.getAll({
        page, limit: LIMIT,
        tabla: tabla || undefined,
        accion: accion || undefined,
        // Días locales → UTC (audit_log.created_at se guarda en UTC sin zona)
        from: desde ? utc(`${desde}T00:00:00`) : undefined,
        to: hasta ? utc(`${hasta}T23:59:59.999`) : undefined,
      });
      setRows(res.data?.data ?? []);
      setTotal(res.data?.meta?.total ?? 0);
    } catch {
      toast.error("Error al cargar la auditoría");
    } finally {
      setLoading(false);
    }
  }, [page, tabla, accion, desde, hasta]);

  useEffect(() => { cargar(); }, [cargar]);

  const totalPaginas = Math.max(1, Math.ceil(total / LIMIT));

  const fmt = (iso: string) => {
    try {
      return new Date(iso).toLocaleString("es-CO", {
        day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
      });
    } catch { return iso; }
  };

  return (
    <div data-feature-id="A-06">
      <h2 className="text-xl font-semibold text-gray-800 mb-4">Auditoría</h2>

      {/* Filtros */}
      <div className="flex flex-wrap gap-3 mb-4">
        <select
          value={tabla}
          onChange={(e) => { setPage(1); setTabla(e.target.value); }}
          className="px-4 py-2 border border-gray-200 rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-[#03D4D9]"
        >
          {TABLAS.map((t) => <option key={t} value={t}>{t || "Todas las tablas"}</option>)}
        </select>
        <select
          value={accion}
          onChange={(e) => { setPage(1); setAccion(e.target.value); }}
          className="px-4 py-2 border border-gray-200 rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-[#03D4D9]"
        >
          {ACCIONES.map((a) => <option key={a} value={a}>{a || "Todas las acciones"}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm text-gray-600">
          Desde
          <input type="date" aria-label="Desde" value={desde} max={hasta || undefined}
            onChange={(e) => { setPage(1); setDesde(e.target.value); }}
            className="px-3 py-2 border border-gray-200 rounded-full text-sm" />
        </label>
        <label className="flex items-center gap-2 text-sm text-gray-600">
          Hasta
          <input type="date" aria-label="Hasta" value={hasta} min={desde || undefined}
            onChange={(e) => { setPage(1); setHasta(e.target.value); }}
            className="px-3 py-2 border border-gray-200 rounded-full text-sm" />
        </label>
      </div>

      {loading ? (
        <div className="p-8 text-center text-gray-400">Cargando…</div>
      ) : rows.length === 0 ? (
        <div className="p-8 text-center text-gray-400">No hay registros de auditoría con esos filtros.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-100 text-left text-xs uppercase tracking-wide text-gray-500">
                <th className="px-4 py-3">Fecha</th>
                <th className="px-4 py-3">Tabla</th>
                <th className="px-4 py-3">Acción</th>
                <th className="px-4 py-3">Registro</th>
                <th className="px-4 py-3">Empleado</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <Fragment key={r.id_audit}>
                <tr
                  className="border-b border-gray-50 text-sm cursor-pointer hover:bg-gray-50"
                  onClick={() => setAbierto(abierto === r.id_audit ? null : r.id_audit)}
                  aria-expanded={abierto === r.id_audit}
                  title="Ver detalle"
                >
                  <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{fmt(r.created_at)}</td>
                  <td className="px-4 py-3 text-gray-700">{r.tabla_afectada}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded-full text-xs ${
                      r.accion === "INSERT" ? "bg-emerald-100 text-emerald-700" :
                      r.accion === "DELETE" ? "bg-red-100 text-red-700" : "bg-blue-100 text-blue-700"
                    }`}>{r.accion}</span>
                  </td>
                  <td className="px-4 py-3 text-gray-500 font-mono text-xs">{r.id_registro?.slice(0, 8) ?? "—"}</td>
                  <td className="px-4 py-3 text-gray-600">{r.empleado_nombre ?? (r.id_empleado ? r.id_empleado.slice(0, 8) : "sistema")}</td>
                </tr>
                {abierto === r.id_audit && (
                  <tr className="bg-gray-50">
                    <td colSpan={5} className="px-4 py-3">
                      <table className="w-full text-xs" aria-label="Detalle del cambio">
                        <thead>
                          <tr className="text-left text-gray-500">
                            <th className="py-1 pr-4">Campo</th>
                            <th className="py-1 pr-4">Datos anteriores</th>
                            <th className="py-1">Datos nuevos</th>
                          </tr>
                        </thead>
                        <tbody>
                          {cambios(r.datos_anteriores, r.datos_nuevos).map((c) => (
                            <tr key={c.campo} className="border-t border-gray-100">
                              <td className="py-1 pr-4 font-mono text-gray-600">{c.campo}</td>
                              <td className="py-1 pr-4 text-red-700 break-all">{c.antes}</td>
                              <td className="py-1 text-emerald-700 break-all">{c.despues}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </td>
                  </tr>
                )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && total > LIMIT && (
        <div className="flex items-center justify-between mt-6">
          <span className="text-sm text-gray-500">Página {page} de {totalPaginas} · {total} registros</span>
          <div className="flex gap-2">
            <Button variant="outline" disabled={page <= 1} className="rounded-full" onClick={() => setPage((p) => Math.max(1, p - 1))}>Anterior</Button>
            <Button variant="outline" disabled={page >= totalPaginas} className="rounded-full" onClick={() => setPage((p) => Math.min(totalPaginas, p + 1))}>Siguiente</Button>
          </div>
        </div>
      )}
    </div>
  );
}
