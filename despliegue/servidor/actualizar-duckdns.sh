#!/usr/bin/env bash
# Mantiene el subdominio de DuckDNS apuntando a la IP pública del VPS.
# Lee credentials/duckdns.env (no se versiona):
#   DUCKDNS_SUBDOMINIO=cardenas        (sin .duckdns.org)
#   DUCKDNS_TOKEN=<token de la cuenta de DuckDNS>
#
# Programarlo cada 5 minutos (crontab -e del usuario ubuntu):
#   */5 * * * * /home/ubuntu/hackathon_gamificacion/despliegue/servidor/actualizar-duckdns.sh >/dev/null 2>&1
# Con una IP pública reservada en Oracle no es imprescindible, pero no estorba.
set -euo pipefail
cd "$(dirname "$0")/.."
CONF=credentials/duckdns.env
[ -f "$CONF" ] || { echo "Falta $CONF" >&2; exit 1; }
# shellcheck disable=SC1090
. "$CONF"
: "${DUCKDNS_SUBDOMINIO:?Falta DUCKDNS_SUBDOMINIO en $CONF}"
: "${DUCKDNS_TOKEN:?Falta DUCKDNS_TOKEN en $CONF}"

# ip= vacío: DuckDNS toma la IP desde la que llega la petición.
respuesta=$(curl -fsS -m 15 "https://www.duckdns.org/update?domains=${DUCKDNS_SUBDOMINIO}&token=${DUCKDNS_TOKEN}&ip=")
if [ "$respuesta" = "OK" ]; then
    echo "DuckDNS actualizado: ${DUCKDNS_SUBDOMINIO}.duckdns.org"
else
    echo "DuckDNS rechazó la actualización (respuesta: $respuesta). Revise el subdominio y el token." >&2
    exit 1
fi
