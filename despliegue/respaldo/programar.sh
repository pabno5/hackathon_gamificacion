#!/bin/sh
# Proceso principal del contenedor de respaldo: una copia diaria a la hora
# RESPALDO_HORA_UTC (por defecto 8 = 3:00 a. m. en Colombia). Si al arrancar no
# hay una copia de las últimas 24 horas, hace una de inmediato.
set -eu
HORA="${RESPALDO_HORA_UTC:-8}"

reciente() {
    [ -f /respaldos/.ultimo ] && [ $(( $(date -u +%s) - $(cat /respaldos/.ultimo) )) -lt 86400 ]
}

intentar() { respaldo.sh || echo "[respaldo] ERROR: la copia falló (ver arriba)"; }

reciente || intentar
while true; do
    ahora=$(( $(date -u +%s) % 86400 ))
    espera=$(( (HORA * 3600 - ahora + 86400) % 86400 ))
    [ "$espera" -gt 0 ] || espera=86400
    echo "[respaldo] próxima copia en $((espera / 3600)) h $(((espera % 3600) / 60)) min"
    sleep "$espera"
    intentar
done
