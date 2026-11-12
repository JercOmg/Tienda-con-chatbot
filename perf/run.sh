#!/usr/bin/env bash
# Ejecuta las pruebas k6 dentro de la red de Docker (sin instalar k6 en el equipo).
# Uso:  bash perf/run.sh <script.js> <nombre-resultado> [TARGET]
# Ej.:  bash perf/run.sh carga_catalogo.js catalogo-gateway http://api-gateway:8000
#       bash perf/run.sh carga_catalogo.js catalogo-directo http://catalog-service:8003
set -euo pipefail
cd "$(dirname "$0")"
SCRIPT=${1:?script k6}
NOMBRE=${2:?nombre del resultado}
TARGET=${3:-http://api-gateway:8000}
DIR=$(pwd -W 2>/dev/null || pwd)

MSYS_NO_PATHCONV=1 docker run --rm \
  --network nexo-market_backend \
  -v "$DIR:/perf" -w /perf \
  -e TARGET="$TARGET" -e ESCENARIO="${ESCENARIO:-}" \
  grafana/k6:1.0.0 run \
  --summary-export "/perf/resultados/$NOMBRE.json" \
  --out "csv=/perf/resultados/$NOMBRE.csv.gz" \
  "$SCRIPT" | tee "resultados/$NOMBRE.txt"
