#!/bin/sh
# Una copia de seguridad completa en /respaldos/<fecha>/:
#   cardenas_app.dump, keycloak.dump  (pg_dump, formato custom)
#   globales.sql                      (roles de PostgreSQL)
#   chatbot.tar.gz                    (PDF del chatbot y su índice)
#   SHA256SUMS
# Conserva las últimas RESPALDO_RETENER copias locales. Si RCLONE_DESTINO está
# definido, sube además una copia cifrada con age (RESPALDO_CLAVE_PUBLICA).
set -eu

DESTINO=/respaldos
RETENER="${RESPALDO_RETENER:-7}"
FECHA=$(date -u +%Y-%m-%d_%H%M)
DIR="$DESTINO/$FECHA"
export PGHOST=postgres PGUSER=postgres PGPASSWORD="$POSTGRES_PASSWORD"

log() { echo "[respaldo $(date -u +%FT%TZ)] $*"; }

# Monitoreo (opcional, p. ej. Healthchecks.io): se avisa al terminar bien y
# también si algo falla. Si deja de llegar el aviso diario, el servicio de
# monitoreo manda el correo.
avisar() {
    [ -n "${RESPALDO_AVISO_URL:-}" ] || return 0
    curl -fsS -m 10 --retry 3 -o /dev/null "$RESPALDO_AVISO_URL$1" || log "aviso: no se pudo notificar al monitoreo"
}
# shellcheck disable=SC2154  # estado se asigna dentro del trap
trap 'estado=$?; [ "$estado" -eq 0 ] || { log "ERROR: la copia falló (código $estado)"; avisar /fail; }' EXIT

mkdir -p "$DIR.parcial"
for db in cardenas_app keycloak; do
    pg_dump -Fc -d "$db" -f "$DIR.parcial/$db.dump"
done
pg_dumpall --globals-only > "$DIR.parcial/globales.sql"
tar -C /datos/chatbot -czf "$DIR.parcial/chatbot.tar.gz" .
(cd "$DIR.parcial" && sha256sum *.dump globales.sql chatbot.tar.gz > SHA256SUMS)
# Solo se da por buena si todo terminó: una copia a medias queda como .parcial.
mv "$DIR.parcial" "$DIR"
log "copia local lista: $DIR ($(du -sh "$DIR" | cut -f1))"

# Retención local: se borran las más antiguas.
ls -1d "$DESTINO"/20*/ 2>/dev/null | sort -r | tail -n +"$((RETENER + 1))" | while read -r viejo; do
    rm -rf "$viejo"
    log "borrada copia antigua: $viejo"
done
rm -rf "$DESTINO"/*.parcial 2>/dev/null || true

# Copia externa cifrada. Las copias tienen datos personales (Ley 1581): fuera
# del VPS solo viajan cifradas. La llave privada la guarda el equipo, no el VPS.
if [ -n "${RCLONE_DESTINO:-}" ]; then
    : "${RESPALDO_CLAVE_PUBLICA:?Falta RESPALDO_CLAVE_PUBLICA para cifrar la copia externa}"
    ARCHIVO="/tmp/cardenas_$FECHA.tar.age"
    tar -C "$DESTINO" -cf - "$FECHA" | age -r "$RESPALDO_CLAVE_PUBLICA" -o "$ARCHIVO"
    rclone copyto "$ARCHIVO" "$RCLONE_DESTINO/cardenas_$FECHA.tar.age"
    rm -f "$ARCHIVO"
    rclone delete --min-age "${RESPALDO_DIAS_EXTERNOS:-30}d" "$RCLONE_DESTINO" || log "aviso: no se pudieron borrar copias externas antiguas"
    log "copia externa subida: $RCLONE_DESTINO/cardenas_$FECHA.tar.age"
else
    log "AVISO: sin copia externa (RCLONE_DESTINO vacío). Perder el VPS sería perder los datos."
fi

date -u +%s > "$DESTINO/.ultimo"
avisar ""
