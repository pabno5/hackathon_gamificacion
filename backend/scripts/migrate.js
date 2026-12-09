#!/usr/bin/env node
/**
 * Runner de migraciones — PostgreSQL estándar.
 *
 * Conexión: DATABASE_URL (o SUPABASE_DATABASE_URL, nombre anterior) del .env.
 *
 * Uso:
 *   node scripts/migrate.js              # base vacía: schema + seed; luego migraciones pendientes
 *   node scripts/migrate.js --seed-only  # solo seed (idempotente)
 *   node scripts/migrate.js --reset      # DROP destructivo de todo el schema public + recrea
 *
 * Migraciones: archivos `config/migrations/*.sql`, en orden alfabético (prefijo
 * de fecha AAAA-MM-DD). Cada una corre en su propia transacción y queda
 * registrada en `schema_migrations`; no deben incluir BEGIN/COMMIT.
 * Las que ya están incorporadas en schema.sql vienen registradas desde el inicio.
 *
 * Bases heredadas (creadas antes del control de migraciones, como la de
 * desarrollo en Supabase): tienen tablas pero no `schema_migrations`. El runner
 * se detiene sin tocar nada; las migraciones se aplican a mano, con respaldo.
 *
 * --reset borra TODAS las tablas, vistas y tipos del schema public.
 * Solo úsalo en una base sin datos que quieras conservar.
 */
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
require('dotenv').config();
const { connectionStringFromEnv } = require('../src/infrastructure/db');

const args = process.argv.slice(2);
const RESET = args.includes('--reset');
const SEED_ONLY = args.includes('--seed-only');

const CONFIG = path.join(__dirname, '..', 'config');
const SCHEMA_FILE = path.join(CONFIG, 'schema.sql');
const SEED_FILE = path.join(CONFIG, 'seed.sql');
const MIGRATIONS_DIR = path.join(CONFIG, 'migrations');

// Borra tablas (y con CASCADE las vistas que dependen de ellas) y tipos enum.
// Las funciones no se borran: schema.sql las crea con CREATE OR REPLACE.
const RESET_SQL = `
DO $$
DECLARE r RECORD;
BEGIN
    FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public') LOOP
        EXECUTE 'DROP TABLE IF EXISTS public.' || quote_ident(r.tablename) || ' CASCADE';
    END LOOP;
    FOR r IN (SELECT typname FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
              WHERE n.nspname = 'public' AND t.typtype = 'e') LOOP
        EXECUTE 'DROP TYPE IF EXISTS public.' || quote_ident(r.typname) || ' CASCADE';
    END LOOP;
END $$;
`;

async function enTransaccion(client, fn) {
  await client.query('BEGIN');
  try {
    await fn();
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  }
}

async function existeTabla(client, nombre) {
  const r = await client.query('SELECT to_regclass($1) AS t', [`public.${nombre}`]);
  return r.rows[0].t !== null;
}

async function contarTablas(client) {
  const r = await client.query("SELECT count(*)::int AS n FROM pg_tables WHERE schemaname = 'public'");
  return r.rows[0].n;
}

async function aplicarPendientes(client) {
  const archivos = fs.existsSync(MIGRATIONS_DIR)
    ? fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort()
    : [];
  const aplicadas = new Set(
    (await client.query('SELECT nombre FROM schema_migrations')).rows.map((r) => r.nombre)
  );
  const pendientes = archivos.filter((f) => !aplicadas.has(f));
  if (!pendientes.length) {
    console.log('Migraciones: ninguna pendiente.');
    return;
  }
  for (const f of pendientes) {
    console.log(`Aplicando migración ${f}...`);
    await enTransaccion(client, async () => {
      await client.query(fs.readFileSync(path.join(MIGRATIONS_DIR, f), 'utf8'));
      await client.query('INSERT INTO schema_migrations (nombre) VALUES ($1)', [f]);
    });
  }
  console.log(`Migraciones: ${pendientes.length} aplicada(s).`);
}

async function run() {
  let conn;
  try {
    conn = connectionStringFromEnv();
  } catch (e) {
    console.error(`ERROR: ${e.message}`);
    process.exit(1);
  }

  const client = new Client({ connectionString: conn });
  await client.connect();
  const info = (await client.query('SELECT current_database() AS db, current_setting(\'TimeZone\') AS tz')).rows[0];
  console.log(`Conectado a la base "${info.db}" (TimeZone=${info.tz}).`);
  if (info.tz !== 'UTC' && info.tz !== 'Etc/UTC') {
    console.warn('AVISO: la base no usa TimeZone=UTC. Configúrala con: ALTER DATABASE <base> SET timezone TO \'UTC\';');
  }

  try {
    if (RESET) {
      console.log('--reset: borrando el schema public completo...');
      await client.query(RESET_SQL);
    }

    if (SEED_ONLY) {
      await client.query(fs.readFileSync(SEED_FILE, 'utf8'));
      console.log('Seed aplicado.');
    } else {
      const tablas = await contarTablas(client);
      if (tablas === 0) {
        console.log('Base vacía: creando schema y datos de partida...');
        await enTransaccion(client, async () => {
          await client.query(fs.readFileSync(SCHEMA_FILE, 'utf8'));
          await client.query(fs.readFileSync(SEED_FILE, 'utf8'));
        });
        console.log('  Schema y seed aplicados.');
      } else if (!(await existeTabla(client, 'schema_migrations'))) {
        console.error(
          `\nERROR: la base tiene ${tablas} tablas pero no la tabla schema_migrations.\n`
          + 'Es una base creada antes del control de migraciones. No se modificó nada.\n'
          + 'Aplica a mano las migraciones de config/migrations/ (con respaldo previo)\n'
          + 'o instala sobre una base vacía.'
        );
        process.exitCode = 1;
        return;
      }
      await aplicarPendientes(client);
    }

    const t = await contarTablas(client);
    const roles = await client.query('SELECT count(*)::int AS n FROM roles');
    const feats = await client.query('SELECT count(*)::int AS n FROM gamificacion_features WHERE activa');
    console.log(`\nVerificación: ${t} tablas, ${roles.rows[0].n} roles, ${feats.rows[0].n} funciones de gamificación activas.`);
  } catch (e) {
    console.error('\nERROR durante la migración (se revirtió el paso en curso):', e.message);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

run();
