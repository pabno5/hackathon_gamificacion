#!/usr/bin/env node
/**
 * Crea el primer usuario admin — Fase 1.8
 *
 * Crea el usuario en Keycloak (client de administración) y enlaza
 * personas + empleados con rol 'admin' y auth_uid.
 *
 * Uso:
 *   node scripts/create-admin.js <email> <password> <nombres> <apellidos> <numero_documento>
 *
 * Ejemplo:
 *   node scripts/create-admin.js admin@cardenas.co Clave1234 Pablo Cardenas 1098765432
 */
const { Client } = require('pg');
require('dotenv').config();
const keycloak = require('../src/infrastructure/keycloak');
const { connectionStringFromEnv } = require('../src/infrastructure/db');

async function main() {
  const [email, password, nombres, apellidos, documento] = process.argv.slice(2);
  if (!email || !password || !nombres || !apellidos || !documento) {
    console.error('Uso: node scripts/create-admin.js <email> <password> <nombres> <apellidos> <numero_documento>');
    process.exit(1);
  }

  // 1. Crear usuario en Keycloak
  let authUid;
  try {
    authUid = await keycloak.crearUsuario({ email, password, nombres, apellidos });
  } catch (e) {
    console.error('Error creando usuario en Keycloak:', e.message);
    process.exit(1);
  }
  console.log('Usuario Keycloak creado:', authUid);

  // 2. Insertar persona + empleado vía SQL (rol admin)
  const pg = new Client({ connectionString: connectionStringFromEnv() });
  await pg.connect();
  try {
    await pg.query('BEGIN');

    const persona = await pg.query(
      `INSERT INTO personas (tipo_documento, numero_documento, nombres, apellidos, correo)
       VALUES ('CC', $1, $2, $3, $4)
       RETURNING id_persona`,
      [documento, nombres, apellidos, email]
    );
    const idPersona = persona.rows[0].id_persona;

    const rol = await pg.query("SELECT id_rol FROM roles WHERE nombre = 'admin' LIMIT 1");
    if (rol.rows.length === 0) throw new Error("Rol 'admin' no existe. Corre el seed primero.");
    const idRol = rol.rows[0].id_rol;

    const empleado = await pg.query(
      `INSERT INTO empleados (id_persona, id_rol, auth_uid, primer_login)
       VALUES ($1, $2, $3, FALSE)
       RETURNING id_empleado`,
      [idPersona, idRol, authUid]
    );

    await pg.query('COMMIT');
    console.log('Empleado admin creado:', empleado.rows[0].id_empleado);
    console.log('\nListo. Login:', email);
  } catch (e) {
    await pg.query('ROLLBACK');
    await keycloak.eliminarUsuario(authUid).catch(() => {});
    console.error('Error insertando admin, revirtiendo (usuario de Keycloak eliminado).');
    console.error(e.message);
    process.exitCode = 1;
  } finally {
    await pg.end();
  }
}

main();
