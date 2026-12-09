/**
 * Pool singleton de PostgreSQL.
 *
 * Antes había 13 pools separados — cada uno reservaba conexiones del
 * servidor hasta agotar la cuota. Singleton arregla eso.
 *
 * Tamaño máx: 10 por defecto (PG_POOL_MAX).
 */
const { Pool, types } = require('pg');
require('dotenv').config();

// Las columnas DATE (fecha_cita, fecha_nacimiento, bloqueos.fecha…) se devuelven
// como texto 'YYYY-MM-DD', no como objeto Date. Por defecto `pg` las convierte a
// medianoche en la zona horaria del servidor, y al serializarlas a JSON (UTC) la
// fecha podía correrse un día según dónde corriera el servidor. Además, el
// cliente de Google Calendar concatenaba ese Date como texto y generaba una
// fecha inválida. Una fecha sin hora no tiene zona: se trata como texto.
types.setTypeParser(types.builtins.DATE, (valor) => valor);

// Las columnas TIMESTAMP sin zona (created_at, updated_at, fecha_visita…) guardan la
// hora UTC: la sesión de PostgreSQL corre en UTC y NOW() escribe la hora universal.
// Por defecto `pg` las interpreta en la zona del proceso Node (America/Bogota), así
// que todas las fechas salían corridas 5 horas hacia el futuro (p. ej. «última
// actividad» del dashboard o la auditoría). Se leen como UTC.
// Requisito: la base debe usar TimeZone=UTC (Supabase y la imagen oficial de
// PostgreSQL lo traen por defecto). El esquema portable (config/schema.sql) ya usa
// TIMESTAMPTZ, que `pg` lee bien sin esto; se mantiene para bases heredadas.
function parseTimestampUTC(valor) {
  return valor == null ? null : new Date(`${valor.replace(' ', 'T')}Z`);
}
types.setTypeParser(types.builtins.TIMESTAMP, parseTimestampUTC);

/**
 * Cadena de conexión: DATABASE_URL. Se acepta SUPABASE_DATABASE_URL (nombre
 * anterior) para no romper los .env existentes.
 */
function connectionStringFromEnv(env = process.env) {
  const connectionString = env.DATABASE_URL || env.SUPABASE_DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL no está definido');
  }
  return connectionString;
}

let pool = null;

function getPool() {
  if (!pool) {
    const connectionString = connectionStringFromEnv();
    pool = new Pool({
      connectionString,
      max: parseInt(process.env.PG_POOL_MAX, 10) || 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
    pool.on('error', (err) => {
      console.error('[db] error inesperado en pool:', err.message);
    });
  }
  return pool;
}

/**
 * Setea el actor (empleado) en una GUC de transacción para que el trigger
 * `trigger_audit_log` registre `audit_log.id_empleado` (PRD NF-03).
 *
 * `set_config(..., true)` es LOCAL a la transacción: no filtra a la siguiente
 * consulta que reutilice la conexión del pool, y sobrevive el modo transaction
 * del pooler de Supabase (a diferencia de un SET de sesión).
 *
 * `idEmpleado` nulo/undefined → actor NULL (acciones de sistema: cron, sync).
 */
async function setActor(client, idEmpleado) {
  await client.query(
    "SELECT set_config('app.current_empleado', $1, true)",
    [idEmpleado ? String(idEmpleado) : '']
  );
}

/**
 * Escritura auditada de un solo statement. Abre transacción, fija el actor y
 * ejecuta la consulta. Usar en INSERT/UPDATE/DELETE sobre tablas con auditoría
 * (personas, citas, historias_clinicas, empleados).
 */
async function queryAs(idEmpleado, text, params) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    await setActor(client, idEmpleado);
    const res = await client.query(text, params);
    await client.query('COMMIT');
    return res;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

/**
 * Escritura auditada multi-statement. Abre transacción, fija el actor y pasa
 * el `client` a `fn` para que todas las consultas compartan la misma sesión
 * (y por tanto el mismo actor). Ideal para operaciones que insertan/actualizan
 * varias filas atómicamente.
 */
async function withActor(idEmpleado, fn) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    await setActor(client, idEmpleado);
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

module.exports = { getPool, queryAs, withActor, setActor, parseTimestampUTC, connectionStringFromEnv };
