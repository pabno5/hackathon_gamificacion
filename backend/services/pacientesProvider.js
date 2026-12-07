// Fuente única de datos de pacientes por documento.
// PACIENTES_PROVIDER=local (default): solo Supabase.
// PACIENTES_PROVIDER=http: consulta una API externa configurable y guarda copia mínima local
// (las citas necesitan id_persona). Ver README "Conectar una API de pacientes".
const { query } = require('../config/dataconnect');

const CAMPOS = ['tipo_documento', 'numero_documento', 'nombres', 'apellidos', 'fecha_nacimiento', 'telefono', 'correo', 'direccion'];
const TIPOS_DOCUMENTO = ['CC', 'TI', 'RC', 'CE', 'PAS', 'PPT', 'NIT'];

// "1.234.567 " -> "1234567"; pasaportes conservan letras
const normalizarNumero = (numero) => String(numero || '').replace(/[\s.]/g, '').toUpperCase();

const buscarLocal = async (tipo, numero) =>
  (await query('SELECT * FROM personas WHERE tipo_documento = $1 AND numero_documento = $2', [tipo, numero])).rows[0] || null;

// mapa: { campoNuestro: "ruta.en.respuesta" }; campos sin mapa se leen con el mismo nombre
const mapear = (externo, mapa = {}) => Object.fromEntries(CAMPOS.map((campo) => [
  campo,
  (mapa[campo] || campo).split('.').reduce((obj, key) => obj?.[key], externo) ?? null
]));

const buscarHttp = async (tipo, numero, env = process.env) => {
  const url = env.PACIENTES_API_URL
    .replace('{tipo}', encodeURIComponent(tipo))
    .replace('{numero}', encodeURIComponent(numero));
  const headers = { Accept: 'application/json' };
  if (env.PACIENTES_API_AUTH === 'bearer') headers.Authorization = `Bearer ${env.PACIENTES_API_TOKEN}`;
  if (env.PACIENTES_API_AUTH === 'apikey') headers[env.PACIENTES_API_KEY_HEADER || 'x-api-key'] = env.PACIENTES_API_TOKEN;

  const res = await fetch(url, { headers, signal: AbortSignal.timeout(Number(env.PACIENTES_API_TIMEOUT_MS) || 5000) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`API de pacientes respondió ${res.status}`);

  const paciente = mapear(await res.json(), JSON.parse(env.PACIENTES_API_MAP || '{}'));
  if (!paciente.nombres || !paciente.apellidos) return null; // respuesta vacía o mapa mal configurado
  return { ...paciente, tipo_documento: tipo, numero_documento: numero };
};

// Crea o actualiza la copia local mínima y la devuelve con id_persona
const guardarCopiaLocal = async (p) => (await query(
  `INSERT INTO personas (${CAMPOS.join(', ')}) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
   ON CONFLICT (tipo_documento, numero_documento) DO UPDATE SET
     nombres = EXCLUDED.nombres, apellidos = EXCLUDED.apellidos,
     fecha_nacimiento = COALESCE(EXCLUDED.fecha_nacimiento, personas.fecha_nacimiento),
     telefono = COALESCE(EXCLUDED.telefono, personas.telefono),
     correo = COALESCE(EXCLUDED.correo, personas.correo),
     direccion = COALESCE(EXCLUDED.direccion, personas.direccion)
   RETURNING *`,
  CAMPOS.map((c) => p[c])
)).rows[0];

// Devuelve { paciente | null, fuente: 'local' | 'externa', aviso? }
const buscarPacientePorDocumento = async (tipo, numeroCrudo, env = process.env) => {
  const numero = normalizarNumero(numeroCrudo);
  if (env.PACIENTES_PROVIDER !== 'http') {
    return { paciente: await buscarLocal(tipo, numero), fuente: 'local' };
  }
  try {
    const externo = await buscarHttp(tipo, numero, env);
    if (!externo) return { paciente: await buscarLocal(tipo, numero), fuente: 'local' };
    return { paciente: await guardarCopiaLocal(externo), fuente: 'externa' };
  } catch (error) {
    console.error('Proveedor de pacientes externo falló, usando datos locales:', error.message);
    return {
      paciente: await buscarLocal(tipo, numero),
      fuente: 'local',
      aviso: 'El sistema externo de pacientes no respondió; se muestran datos locales.'
    };
  }
};

module.exports = { buscarPacientePorDocumento, buscarHttp, mapear, normalizarNumero, TIPOS_DOCUMENTO };
