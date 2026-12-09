#!/bin/sh
# Se ejecuta UNA vez, cuando el volumen de datos está vacío (imagen oficial de
# PostgreSQL). Crea las dos bases con un usuario propio cada una:
#   cardenas_app  → la API
#   keycloak      → Keycloak
# Las contraseñas llegan por variables de entorno (despliegue/.env).
set -eu

: "${APP_DB_PASSWORD:?Falta APP_DB_PASSWORD}"
: "${KC_DB_PASSWORD:?Falta KC_DB_PASSWORD}"

psql -v ON_ERROR_STOP=1 \
     -v app_pw="$APP_DB_PASSWORD" \
     -v kc_pw="$KC_DB_PASSWORD" \
     --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<'EOSQL'
CREATE ROLE cardenas_app LOGIN PASSWORD :'app_pw';
CREATE DATABASE cardenas_app OWNER cardenas_app;
ALTER DATABASE cardenas_app SET timezone TO 'UTC';

CREATE ROLE keycloak LOGIN PASSWORD :'kc_pw';
CREATE DATABASE keycloak OWNER keycloak;
ALTER DATABASE keycloak SET timezone TO 'UTC';

-- Ningún usuario de aplicación puede entrar a la base del otro.
REVOKE CONNECT ON DATABASE cardenas_app FROM PUBLIC;
REVOKE CONNECT ON DATABASE keycloak FROM PUBLIC;
GRANT CONNECT ON DATABASE cardenas_app TO cardenas_app;
GRANT CONNECT ON DATABASE keycloak TO keycloak;
EOSQL

echo "Bases cardenas_app y keycloak creadas."
