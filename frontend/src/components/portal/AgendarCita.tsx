import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { toast } from "sonner";
import { ArrowLeft, Calendar, CheckCircle2, Clock, Stethoscope } from "lucide-react";
import { Button } from "../ui/button";
import { agendaAPI, citasAPI, especialidadesAPI, sedesAPI } from "../../service/api";
import { notifyClick } from "../../lib/progressTracker";

/**
 * Paso "agendar" del flujo de Citas: fechas → horarios → especialista → confirmar.
 * Usa la disponibilidad real de la agenda (GET /agenda/disponibilidad: jornada,
 * almuerzo, bloqueos y citas ocupadas) y crea la cita con POST /citas.
 */
type Paciente = { id_persona: string; nombres: string; apellidos: string; tipo_documento?: string; numero_documento: string };
type Disp = { id_medico: string; nombre_medico: string; disponibilidad: { fecha: string; slots: string[] }[] };
type Opcion = { id: string; nombre: string };

const DIAS = 14;
const pad = (n: number) => String(n).padStart(2, "0");
const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const etiquetaFecha = (f: string) => {
  const t = new Date(`${f}T12:00:00`).toLocaleDateString("es-CO", { weekday: "short", day: "numeric", month: "short" });
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const etiquetaHora = (h: string) => {
  const [hh, mm] = h.split(":").map(Number);
  return `${((hh + 11) % 12) + 1}:${pad(mm)} ${hh < 12 ? "a. m." : "p. m."}`;
};
const sumarMin = (h: string, min: number) => {
  const [hh, mm] = h.split(":").map(Number);
  const t = hh * 60 + mm + min;
  return `${pad(Math.floor(t / 60) % 24)}:${pad(t % 60)}`;
};

const chip = (activo: boolean) =>
  `p-3 rounded-xl border-2 text-sm transition-all ${
    activo ? "bg-[#038996] border-[#038996] text-white" : "bg-white border-[#01EDDF] hover:bg-[#01EDDF]/10 text-gray-700"
  }`;

export default function AgendarCita({ paciente, onVolver }: { paciente: Paciente; onVolver: () => void }) {
  const navigate = useNavigate();
  const [sedes, setSedes] = useState<Opcion[]>([]);
  const [especialidades, setEspecialidades] = useState<Opcion[]>([]);
  const [idSede, setIdSede] = useState("");
  const [idEspecialidad, setIdEspecialidad] = useState("");

  const [disp, setDisp] = useState<Disp[]>([]);
  const [duracion, setDuracion] = useState(30);
  const [cargando, setCargando] = useState(false);
  const [recarga, setRecarga] = useState(0);

  const [fecha, setFecha] = useState<string | null>(null);
  const [hora, setHora] = useState<string | null>(null);
  const [idMedico, setIdMedico] = useState<string | null>(null);
  const [canal, setCanal] = useState<"presencial" | "telefonico">("presencial");
  const [motivo, setMotivo] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [confirmada, setConfirmada] = useState<null | { medico: string; sede: string }>(null);

  // Catálogos
  useEffect(() => {
    sedesAPI.getAll({ activas: "true" }).then(({ data }) => {
      const lista = (data?.data ?? []).map((s: any) => ({ id: s.id_sede, nombre: s.nombre }));
      setSedes(lista);
      if (lista.length === 1) setIdSede(lista[0].id);
    }).catch(() => toast.error("No se pudieron cargar las sedes"));
    especialidadesAPI.getAll({ activas: "true" }).then(({ data }) => {
      setEspecialidades((data?.data ?? []).map((e: any) => ({ id: e.id_especialidad, nombre: e.nombre })));
    }).catch(() => { /* filtro opcional */ });
  }, []);

  // Disponibilidad real de los próximos 14 días para la sede/especialidad elegidas
  useEffect(() => {
    if (!idSede) { setDisp([]); return; }
    let vigente = true;
    setCargando(true);
    setFecha(null); setHora(null); setIdMedico(null);
    agendaAPI.disponibilidad({ id_sede: idSede, id_especialidad: idEspecialidad || undefined, fecha: hoy(), dias: DIAS })
      .then(({ data }) => {
        if (!vigente) return;
        setDisp(data?.data?.medicos ?? []);
        setDuracion(data?.data?.duracion_slot_min || 30);
      })
      .catch(() => vigente && toast.error("No se pudo consultar la disponibilidad"))
      .finally(() => vigente && setCargando(false));
    return () => { vigente = false; };
  }, [idSede, idEspecialidad, recarga]);

  const slotsDe = (m: Disp, f: string) => m.disponibilidad.find((d) => d.fecha === f)?.slots ?? [];

  const fechas = useMemo(() => {
    const todas = Array.from({ length: DIAS }, (_, i) => {
      const d = new Date(); d.setDate(d.getDate() + i);
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    });
    return todas.map((f) => ({ fecha: f, libre: disp.some((m) => slotsDe(m, f).length > 0) }));
  }, [disp]);

  const horas = useMemo(
    () => (fecha ? Array.from(new Set(disp.flatMap((m) => slotsDe(m, fecha)))).sort() : []),
    [disp, fecha]
  );
  const medicosLibres = useMemo(
    () => (fecha && hora ? disp.filter((m) => slotsDe(m, fecha).includes(hora)) : []),
    [disp, fecha, hora]
  );

  const confirmar = async () => {
    if (!fecha || !hora || !idMedico || !idSede) return;
    if (!motivo.trim()) { toast.error("Escribe el motivo de la cita"); return; }
    setGuardando(true);
    try {
      await citasAPI.create({
        id_paciente: paciente.id_persona,
        id_medico: idMedico,
        id_sede: idSede,
        id_especialidad: idEspecialidad || null,
        fecha_cita: `${fecha}T${hora}:00`,
        hora_inicio: hora,
        hora_fin: sumarMin(hora, duracion),
        canal,
        motivo: motivo.trim(),
      });
      try { notifyClick(canal === "telefonico" ? "R-05" : "R-04"); } catch { /* noop */ }
      toast.success("Cita agendada correctamente");
      setConfirmada({
        medico: disp.find((m) => m.id_medico === idMedico)?.nombre_medico ?? "",
        sede: sedes.find((s) => s.id === idSede)?.nombre ?? "",
      });
    } catch (err: any) {
      const msg = err.response?.data?.error?.message || err.response?.data?.message;
      toast.error(msg || "No se pudo agendar la cita");
      // El horario pudo ocuparse mientras tanto: refrescar
      if (err.response?.status === 409) setRecarga((n) => n + 1);
    } finally {
      setGuardando(false);
    }
  };

  const nombrePaciente = `${paciente.nombres} ${paciente.apellidos}`;

  if (confirmada && fecha && hora) {
    return (
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-xl mx-auto">
        <div className="bg-white rounded-3xl shadow-xl p-10 text-center space-y-6">
          <CheckCircle2 className="w-16 h-16 mx-auto text-emerald-500" />
          <h1 className="text-gray-800">Cita agendada</h1>
          <div className="text-left bg-gray-50 rounded-2xl p-6 space-y-2 text-gray-700">
            <p><strong>Paciente:</strong> {nombrePaciente} ({paciente.tipo_documento} {paciente.numero_documento})</p>
            <p><strong>Fecha:</strong> {etiquetaFecha(fecha)} · {etiquetaHora(hora)}</p>
            <p><strong>Especialista:</strong> {confirmada.medico}</p>
            <p><strong>Sede:</strong> {confirmada.sede}</p>
            <p><strong>Motivo:</strong> {motivo}</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button variant="outline" className="rounded-full" onClick={() => navigate("/portal/inicio")}>Volver al inicio</Button>
            <Button className="rounded-full bg-[#03D4D9] hover:bg-[#01EDDF] text-white" onClick={() => navigate("/portal/agenda")}>Ver en la agenda</Button>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-5xl mx-auto space-y-6">
      <div className="text-center">
        <h1 className="text-gray-800 mb-2">Agendar cita médica</h1>
        <p className="text-gray-600">
          Paciente: <strong>{nombrePaciente}</strong> · {paciente.tipo_documento} {paciente.numero_documento}
        </p>
      </div>

      {/* Sede y especialidad */}
      <div className="bg-white rounded-2xl shadow-lg p-6 border border-gray-100 grid grid-cols-1 md:grid-cols-2 gap-4">
        <label className="flex flex-col gap-2 text-sm text-gray-700">
          Sede*
          <select className="h-11 rounded-xl border border-gray-200 px-3 bg-gray-50" value={idSede} onChange={(e) => setIdSede(e.target.value)}>
            <option value="">Selecciona una sede</option>
            {sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-2 text-sm text-gray-700">
          Especialidad (opcional)
          <select className="h-11 rounded-xl border border-gray-200 px-3 bg-gray-50" value={idEspecialidad} onChange={(e) => setIdEspecialidad(e.target.value)}>
            <option value="">Todas</option>
            {especialidades.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
          </select>
        </label>
      </div>

      {idSede && (
        <div className="bg-white rounded-2xl shadow-lg p-6 border border-gray-100">
          <h2 className="text-gray-800 mb-4 flex items-center gap-2"><Calendar className="w-5 h-5 text-[#038996]" /> Fechas disponibles</h2>
          {cargando ? (
            <p className="text-gray-500 text-sm">Consultando disponibilidad…</p>
          ) : disp.length === 0 ? (
            <p className="text-gray-500 text-sm">No hay médicos asignados a esta sede{idEspecialidad ? " con esa especialidad" : ""}.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-3">
              {fechas.map((f) => (
                <button
                  key={f.fecha}
                  type="button"
                  disabled={!f.libre}
                  onClick={() => { setFecha(f.fecha); setHora(null); setIdMedico(null); }}
                  className={f.libre ? chip(fecha === f.fecha) : "p-3 rounded-xl border-2 text-sm bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed"}
                >
                  <span>{etiquetaFecha(f.fecha)}</span>
                  {!f.libre && <span className="block text-xs">Sin cupos</span>}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {fecha && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-white rounded-2xl shadow-lg p-6 border border-gray-100">
          <h2 className="text-gray-800 mb-4 flex items-center gap-2"><Clock className="w-5 h-5 text-[#038996]" /> Horarios disponibles</h2>
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {horas.map((h) => (
              <button key={h} type="button" className={chip(hora === h)} onClick={() => { setHora(h); setIdMedico(null); }}>
                {etiquetaHora(h)}
              </button>
            ))}
          </div>
        </motion.div>
      )}

      {hora && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-white rounded-2xl shadow-lg p-6 border border-gray-100 space-y-4">
          <h2 className="text-gray-800 flex items-center gap-2"><Stethoscope className="w-5 h-5 text-[#038996]" /> Especialistas disponibles</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {medicosLibres.map((m) => (
              <button key={m.id_medico} type="button" className={`${chip(idMedico === m.id_medico)} text-left`} onClick={() => setIdMedico(m.id_medico)}>
                {m.nombre_medico}
              </button>
            ))}
          </div>

          {idMedico && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <label className="flex flex-col gap-2 text-sm text-gray-700 md:col-span-2">
                Motivo*
                <input
                  className="h-11 rounded-xl border border-gray-200 px-3 bg-gray-50"
                  placeholder="Ej: Consulta general, control…"
                  maxLength={255}
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                />
              </label>
              <label className="flex flex-col gap-2 text-sm text-gray-700">
                Canal*
                <select className="h-11 rounded-xl border border-gray-200 px-3 bg-gray-50" value={canal} onChange={(e) => setCanal(e.target.value as any)}>
                  <option value="presencial">Presencial</option>
                  <option value="telefonico">Telefónico</option>
                </select>
              </label>
            </div>
          )}
        </motion.div>
      )}

      <div className="flex flex-col sm:flex-row gap-3 justify-between">
        <Button variant="outline" className="rounded-full" onClick={onVolver}>
          <ArrowLeft className="w-4 h-4 mr-2" /> Volver
        </Button>
        <Button
          className="rounded-full bg-gradient-to-r from-[#01EDDF] to-[#03D4D9] text-white px-8 disabled:opacity-50"
          disabled={!idMedico || guardando}
          onClick={confirmar}
        >
          {guardando ? "Agendando…" : "Confirmar cita"}
        </Button>
      </div>
    </motion.div>
  );
}
