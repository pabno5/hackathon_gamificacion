#!/usr/bin/env bash
# Crea despliegue/.env a partir de .env.example con todas las contraseñas y
# secretos generados al azar (hexadecimal: sirven en URLs y en el realm).
#
# Uso, desde la carpeta despliegue/:
#   bash servidor/generar-env.sh <dominio>      p. ej. cardenas.duckdns.org
#
# No sobrescribe un .env existente. Después hay que completar a mano lo que
# viene de cuentas externas (correo, Groq, copia externa); el script lo lista.
# Guarde las contraseñas generadas en el gestor del equipo.
set -euo pipefail
cd "$(dirname "$0")/.."

DOMINIO="${1:-}"
[ -n "$DOMINIO" ] || { echo "Uso: bash servidor/generar-env.sh <dominio>" >&2; exit 1; }
case "$DOMINIO" in
    http://* | https://* | */*) echo "El dominio va sin https:// y sin rutas (p. ej. cardenas.duckdns.org)" >&2; exit 1 ;;
esac
[ ! -e .env ] || { echo ".env ya existe; no se sobrescribe. Bórrelo primero si quiere generarlo de nuevo." >&2; exit 1; }
[ -f .env.example ] || { echo "No se encuentra .env.example (¿está en despliegue/?)" >&2; exit 1; }

secreto() { openssl rand -hex 24; }
declare -A VALORES=(
    [DOMINIO]="$DOMINIO"
    [POSTGRES_PASSWORD]="$(secreto)"
    [APP_DB_PASSWORD]="$(secreto)"
    [KC_DB_PASSWORD]="$(secreto)"
    [KC_ADMIN_PASSWORD]="$(secreto)"
    [KC_ADMIN_CLIENT_SECRET]="$(secreto)"
    [CHATBOT_INTERNAL_SECRET]="$(secreto)"
)

umask 077
tmp=$(mktemp .env.XXXXXX)
while IFS= read -r linea || [ -n "$linea" ]; do
    linea="${linea%$'\r'}"
    nombre="${linea%%=*}"
    if [[ "$linea" =~ ^[A-Z_]+=$ ]] && [ -n "${VALORES[$nombre]+x}" ]; then
        echo "$nombre=${VALORES[$nombre]}"
    else
        echo "$linea"
    fi
done < .env.example > "$tmp"
mv "$tmp" .env
chmod 600 .env

echo "Creado despliegue/.env (solo lo lee su dueño)."
echo "Generados: ${!VALORES[*]}" | sed 's/DOMINIO //'
echo
echo "Falta completar a mano:"
grep -E '^[A-Z_]+=$' .env | cut -d= -f1 | sed 's/^/  - /'
echo
echo "Guarde una copia de .env en el gestor de contraseñas del equipo."
