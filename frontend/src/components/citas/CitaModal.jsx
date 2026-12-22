import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { agendaAPI, personasAPI } from '../../service/api';
import './CitaModal.css';
import { toast } from 'sonner@2.0.3';

// Fecha/hora locales (sin toISOString: desplazaría la hora a UTC)
const localFecha = (d) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const localHora = (d) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const CitaModal = ({ cita, medicos, sedes = [], onSave, onDelete, onClose }) => {
  const navigate = useNavigate();
  // Paciente: se busca por número de documento (no se precargan todos)
  const [docBusqueda, setDocBusqueda] = useState('');
  const [paciente, setPaciente] = useState(null);
  const [buscandoPaciente, setBuscandoPaciente] = useState(false);
  const [pacienteNoEncontrado, setPacienteNoEncontrado] = useState(false);
  const [formData, setFormData] = useState({
    id_paciente: '',
    id_medico: '',
    id_sede: '',
    canal: 'presencial',
    fecha: '',
    hora: '',
    motivo: '',
    estado: 'pendiente',
    observaciones: '',
  });

  const [errors, setErrors] = useState({});

  // Turnos disponibles (BE-02): se cargan al elegir médico + fecha.
  // Si la API falla, `slotsError` degrada a un input de hora manual.
  const [slots, setSlots] = useState([]);
  const [cargandoSlots, setCargandoSlots] = useState(false);
  const [slotsError, setSlotsError] = useState(false);
  const [duracionSlot, setDuracionSlot] = useState(30);

  useEffect(() => {
    if (cita) {
      // (Sin console.log de la cita: contiene datos personales del paciente y
      // quedaban visibles en la consola del navegador.)
      const dt = cita.fecha_cita ? new Date(cita.fecha_cita) : null;
      // Al editar, la cita ya trae los datos del paciente
      setPaciente(cita.paciente?.id_persona ? cita.paciente : null);
      setDocBusqueda(cita.paciente?.numero_documento || '');
      setPacienteNoEncontrado(false);
      setFormData({
        id_paciente: cita.id_paciente || '',
        id_medico: cita.id_medico || '',
        id_sede: cita.id_sede || '',
        canal: cita.canal || 'presencial',
        fecha: dt ? localFecha(dt) : '',
        // Al editar, la hora original se conserva como opción aunque el slot
        // figure ocupado (lo ocupa esta misma cita).
        // Cita nueva desde un hueco de Día/Semana: se precarga la hora del hueco
        // (en Mes el hueco no trae hora: llega a medianoche).
        hora: dt && (cita.id_cita || localHora(dt) !== '00:00') ? localHora(dt) : '',
        motivo: cita.motivo || '',
        estado: cita.estado || 'pendiente',
        observaciones: cita.observaciones || '',
      });
    }
  }, [cita]);

  // Cargar turnos libres del médico para la fecha elegida (BE-02)
  useEffect(() => {
    if (!formData.id_medico || !formData.fecha) {
      setSlots([]);
      return;
    }
    let vigente = true;
    (async () => {
      setCargandoSlots(true);
      setSlotsError(false);
      try {
        const res = await agendaAPI.disponibilidad({
          id_medico: formData.id_medico,
          fecha: formData.fecha,
          dias: 1,
        });
        if (!vigente) return;
        const data = res.data?.data;
        setDuracionSlot(data?.duracion_slot_min || 30);
        const libres = data?.medicos?.[0]?.disponibilidad?.[0]?.slots ?? [];
        // Al editar: la hora original de ESTA cita cuenta como ocupada en el
        // backend; se re-agrega como opción para poder dejarla igual.
        const horaOriginal = cita?.id_cita && cita?.fecha_cita &&
          localFecha(new Date(cita.fecha_cita)) === formData.fecha
          ? localHora(new Date(cita.fecha_cita))
          : null;
        const set = new Set(libres);
        if (horaOriginal) set.add(horaOriginal);
        setSlots(Array.from(set).sort());
        // La hora precargada del hueco se conserva sólo si ese médico la tiene libre
        setFormData((prev) => {
          if (!prev.hora || set.has(prev.hora)) return prev;
          toast.info(`El médico no tiene libre las ${prev.hora}; elige otro turno.`);
          return { ...prev, hora: '' };
        });
      } catch {
        if (vigente) setSlotsError(true); // degrada a hora manual
      } finally {
        if (vigente) setCargandoSlots(false);
      }
    })();
    return () => { vigente = false; };
  }, [formData.id_medico, formData.fecha, cita]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    // Limpiar error del campo
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };


  const validate = () => {
    const newErrors = {};

    if (!formData.id_paciente) {
      newErrors.id_paciente = 'Busca y selecciona al paciente por su documento';
    }

    if (!formData.id_medico) {
      newErrors.id_medico = 'Debe seleccionar un médico';
    }

    if (!formData.id_sede) {
      newErrors.id_sede = 'Debe seleccionar una sede';
    }

    if (!formData.fecha) {
      newErrors.fecha = 'Debe seleccionar una fecha';
    }

    if (!formData.hora) {
      newErrors.hora = 'Debe seleccionar una hora';
    }

    if (!formData.motivo || formData.motivo.trim() === '') {
      newErrors.motivo = 'El motivo es obligatorio';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!validate()) {
      return;
    }

    // hora_fin = hora elegida + duración del slot (config de turnos)
    const [h, m] = formData.hora.split(':').map(Number);
    const finMin = h * 60 + m + duracionSlot;
    const pad = (n) => String(n).padStart(2, '0');
    const hora_fin = `${pad(Math.floor(finMin / 60) % 24)}:${pad(finMin % 60)}`;

    const { fecha, hora, ...resto } = formData;
    const dataToSend = {
      ...resto,
      fecha_cita: `${fecha}T${hora}:00`,
      hora_inicio: hora,
      hora_fin,
    };

    onSave(dataToSend);
  };

  const handleDelete = () => {
    if (cita?.id_cita) {
      onDelete(cita.id_cita);
    }
  };

  const buscarPaciente = async () => {
    const doc = docBusqueda.trim();
    if (!doc) {
      setErrors((prev) => ({ ...prev, id_paciente: 'Escribe el número de documento' }));
      return;
    }
    setBuscandoPaciente(true);
    setPacienteNoEncontrado(false);
    try {
      const { data } = await personasAPI.getByDocumento(doc);
      setPaciente(data.data);
      setFormData((prev) => ({ ...prev, id_paciente: data.data.id_persona }));
      setErrors((prev) => ({ ...prev, id_paciente: '' }));
    } catch (err) {
      setPaciente(null);
      setFormData((prev) => ({ ...prev, id_paciente: '' }));
      if (err.response?.status === 404) setPacienteNoEncontrado(true);
      else toast.error('No se pudo buscar el paciente. Intenta de nuevo.');
    } finally {
      setBuscandoPaciente(false);
    }
  };

  const cambiarPaciente = () => {
    setPaciente(null);
    setDocBusqueda('');
    setFormData((prev) => ({ ...prev, id_paciente: '' }));
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{cita?.id_cita ? 'Editar Cita' : 'Nueva Cita'}</h3>
          <button className="btn-close" onClick={onClose}>&times;</button>
        </div>

        <form onSubmit={handleSubmit} className="cita-form">
          <div className="form-group">
            <label htmlFor="doc_paciente">
              Paciente <span className="required">*</span>
            </label>
            {paciente ? (
              <div className="paciente-seleccionado">
                <div>
                  <strong>{paciente.nombres} {paciente.apellidos}</strong>
                  <small>{paciente.tipo_documento} {paciente.numero_documento}</small>
                </div>
                <button type="button" className="btn-cancel" onClick={cambiarPaciente}>
                  Cambiar
                </button>
              </div>
            ) : (
              <div className="paciente-busqueda">
                <input
                  id="doc_paciente"
                  type="text"
                  inputMode="numeric"
                  placeholder="Número de documento del paciente"
                  value={docBusqueda}
                  onChange={(e) => { setDocBusqueda(e.target.value); setPacienteNoEncontrado(false); }}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); buscarPaciente(); } }}
                  className={errors.id_paciente ? 'error' : ''}
                  autoFocus
                />
                <button type="button" className="btn-save" onClick={buscarPaciente} disabled={buscandoPaciente}>
                  {buscandoPaciente ? 'Buscando...' : 'Buscar'}
                </button>
              </div>
            )}
            {pacienteNoEncontrado && (
              <div className="paciente-no-encontrado">
                <span>No hay ningún paciente con ese documento.</span>
                <button type="button" className="btn-cancel" onClick={() => { onClose(); navigate('/portal/citas'); }}>
                  Registrar paciente
                </button>
              </div>
            )}
            {errors.id_paciente && <span className="error-message">{errors.id_paciente}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="id_medico">
              Médico <span className="required">*</span>
            </label>
            <select
              id="id_medico"
              name="id_medico"
              value={formData.id_medico}
              onChange={handleChange}
              className={errors.id_medico ? 'error' : ''}
            >
              <option value="">Seleccione un médico</option>
              {medicos.map(medico => (
                <option key={medico.id_medico} value={medico.id_medico}>
                  Dr(a). {medico.nombres} {medico.apellidos} - {medico.numero_licencia}
                </option>
              ))}
            </select>
            {errors.id_medico && <span className="error-message">{errors.id_medico}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="id_sede">
              Sede <span className="required">*</span>
            </label>
            <select
              id="id_sede"
              name="id_sede"
              value={formData.id_sede}
              onChange={handleChange}
              className={errors.id_sede ? 'error' : ''}
            >
              <option value="">Seleccione una sede</option>
              {sedes.map(sede => (
                <option key={sede.id_sede} value={sede.id_sede}>
                  {sede.nombre}
                </option>
              ))}
            </select>
            {errors.id_sede && <span className="error-message">{errors.id_sede}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="canal">
              Canal de agendamiento <span className="required">*</span>
            </label>
            <select
              id="canal"
              name="canal"
              value={formData.canal}
              onChange={handleChange}
            >
              <option value="presencial">Presencial</option>
              <option value="telefonico">Telefónico (callcenter)</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="fecha">
              Fecha <span className="required">*</span>
            </label>
            <input
              type="date"
              id="fecha"
              name="fecha"
              value={formData.fecha}
              onChange={handleChange}
              className={errors.fecha ? 'error' : ''}
            />
            {errors.fecha && <span className="error-message">{errors.fecha}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="hora">
              Hora <span className="required">*</span>
            </label>
            {slotsError ? (
              // La API de turnos falló: hora manual como fallback
              <input
                type="time"
                id="hora"
                name="hora"
                value={formData.hora}
                onChange={handleChange}
                className={errors.hora ? 'error' : ''}
              />
            ) : (
              <select
                id="hora"
                name="hora"
                value={formData.hora}
                onChange={handleChange}
                disabled={!formData.id_medico || !formData.fecha || cargandoSlots}
                className={errors.hora ? 'error' : ''}
              >
                <option value="">
                  {!formData.id_medico || !formData.fecha
                    ? 'Selecciona médico y fecha primero'
                    : cargandoSlots
                      ? 'Cargando turnos...'
                      : slots.length === 0
                        ? 'Sin turnos disponibles ese día'
                        : 'Selecciona un turno'}
                </option>
                {formData.hora && !slots.includes(formData.hora) && (
                  <option value={formData.hora}>{formData.hora}</option>
                )}
                {slots.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            )}
            {errors.hora && <span className="error-message">{errors.hora}</span>}
            {!slotsError && formData.id_medico && formData.fecha && !cargandoSlots && (
              <small className="form-hint">
                Turnos libres del médico (jornada, almuerzo y bloqueos ya descontados) · {duracionSlot} min por cita
              </small>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="motivo">
              Motivo <span className="required">*</span>
            </label>
            <input
              type="text"
              id="motivo"
              name="motivo"
              value={formData.motivo}
              onChange={handleChange}
              placeholder="Ej: Consulta general, Control, etc."
              className={errors.motivo ? 'error' : ''}
              maxLength={255}
            />
            {errors.motivo && <span className="error-message">{errors.motivo}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="estado">Estado</label>
            <select
              id="estado"
              name="estado"
              value={formData.estado}
              onChange={handleChange}
            >
              <option value="pendiente">Pendiente</option>
              <option value="confirmada">Confirmada</option>
              <option value="completada">Completada</option>
              <option value="cancelada">Cancelada</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="observaciones">Observaciones</label>
            <textarea
              id="observaciones"
              name="observaciones"
              value={formData.observaciones}
              onChange={handleChange}
              placeholder="Observaciones adicionales..."
              rows={4}
            />
          </div>

          <div className="modal-actions">
            {cita?.id_cita && (
              <button
                type="button"
                className="btn-delete"
                onClick={handleDelete}
              >
                Cancelar cita
              </button>
            )}
            <div className="actions-right">
              <button type="button" className="btn-cancel" onClick={onClose}>
                Cancelar
              </button>
              <button type="submit" className="btn-save">
                {cita?.id_cita ? 'Actualizar' : 'Crear'} Cita
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CitaModal;

