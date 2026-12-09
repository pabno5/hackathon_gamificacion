#!/usr/bin/env bash
# Guarda un secreto en un archivo de variables (.env) sin mostrarlo en
# pantalla ni dejarlo en el historial de la terminal.
#
# Uso (desde despliegue/):
#   bash servidor/poner-secreto.sh .env GROQ_API_KEY
#   bash servidor/poner-secreto.sh credentials/duckdns.env DUCKDNS_TOKEN
#
# Si la variable ya existe en el archivo, reemplaza su valor; si no, la agrega.
# El valor se guarda entre comillas simples, que Docker Compose y bash leen
# literalmente (sin interpretar $). El archivo queda con permisos 600.
set -euo pipefail

archivo=${1:-}
var=${2:-}
falla() { echo "ERROR: $*" >&2; exit 1; }

[ -n "$archivo" ] && [ -n "$var" ] || falla "uso: bash servidor/poner-secreto.sh <archivo> <VARIABLE>"
[[ $var =~ ^[A-Z_][A-Z0-9_]*$ ]] || falla "nombre de variable no válido: $var"

umask 077
mkdir -p "$(dirname "$archivo")"

read -rsp "Valor de $var (no se muestra al escribir ni al pegar): " valor
echo
[ -n "$valor" ] || falla "valor vacío; no se cambió nada."
case $valor in
  *"'"*) falla "el valor no puede contener comillas simples (')." ;;
esac

tmp=$(mktemp "$archivo.XXXXXX")
trap 'rm -f "$tmp"' EXIT
encontrado=0
if [ -f "$archivo" ]; then
  while IFS= read -r linea || [ -n "$linea" ]; do
    if [[ $linea == "$var="* ]]; then
      printf "%s='%s'\n" "$var" "$valor"
      encontrado=1
    else
      printf '%s\n' "$linea"
    fi
  done < "$archivo" > "$tmp"
fi
[ "$encontrado" -eq 1 ] || printf "%s='%s'\n" "$var" "$valor" >> "$tmp"
chmod 600 "$tmp"
mv "$tmp" "$archivo"
trap - EXIT
echo "$var guardada en $archivo (${#valor} caracteres)."
