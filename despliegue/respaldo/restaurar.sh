#!/bin/sh
# Restaura una copia hecha por respaldo.sh. REEMPLAZA las bases actuales.
#
#   docker compose stop api keycloak
#   docker compose run --rm respaldo restaurar.sh <carpeta> [--si]
#   docker compose up -d
#
# <carpeta>: nombre dentro de /respaldos (p. ej. 2026-12-09_0800) o ruta completa.
# Para una copia externa: descifrarla antes con
#   age -d -i <llave-privada> cardenas_<fecha>.tar.age | tar -xf - -C respaldos/
set -eu

[ $# -ge 1 ] || { echo "Uso: restaurar.sh <carpeta> [--si]"; ls -1 /respaldos 2>/dev/null; exit 1; }
DIR="$1"; [ -d "$DIR" ] || DIR="/respaldos/$1"
[ -d "$DIR" ] || { echo "No existe la copia $1"; exit 1; }

(cd "$DIR" && sha256sum -c SHA256SUMS) || { echo "La copia está dañada (SHA256SUMS no coincide). No se restaura."; exit 1; }

if [ "${2:-}" != "--si" ]; then
    echo "Esto BORRA las bases cardenas_app y keycloak y las reemplaza por la copia"
    echo "$DIR. Repetir con --si para confirmar."
    exit 1
fi

export PGHOST=postgres PGUSER=postgres PGPASSWORD="$POSTGRES_PASSWORD"

# Los roles existen si el volumen se creó con 01-bases.sh; si no, se crean.
for rol in cardenas_app keycloak; do
    psql -v ON_ERROR_STOP=1 -tAc "SELECT 1 FROM pg_roles WHERE rolname='$rol'" | grep -q 1 \
        || psql -v ON_ERROR_STOP=1 -c "CREATE ROLE $rol LOGIN"
done

for db in cardenas_app keycloak; do
    echo "Restaurando $db..."
    psql -v ON_ERROR_STOP=1 -q -o /dev/null <<EOSQL
SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$db' AND pid <> pg_backend_pid();
DROP DATABASE IF EXISTS $db;
CREATE DATABASE $db OWNER $db;
ALTER DATABASE $db SET timezone TO 'UTC';
REVOKE CONNECT ON DATABASE $db FROM PUBLIC;
GRANT CONNECT ON DATABASE $db TO $db;
EOSQL
    pg_restore --exit-on-error -d "$db" "$DIR/$db.dump"
done

# Las copias anteriores al paso del chatbot a Railway traen chatbot.tar.gz: no
# se restaura aquí. Si hiciera falta, sus PDF se suben de nuevo desde el portal.
if [ -f "$DIR/chatbot.tar.gz" ]; then
    echo "La copia incluye chatbot.tar.gz (PDF del chatbot anterior a Railway): no se restaura."
fi

echo "Restauración terminada desde $DIR. Iniciar los servicios: docker compose up -d"
echo "Si el servidor es nuevo, las contraseñas de cardenas_app y keycloak deben ser las del .env."
