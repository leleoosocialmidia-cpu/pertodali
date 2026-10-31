#!/usr/bin/env sh
# Filtra o extrato do OpenStreetMap e exporta GeoJSON (sequência) para scripts/sweep.ts.
# Uso: scripts/sweep-extract.sh <arquivo .osm.pbf ou .osm> <pasta de saída> "<filtros hospedagens>" "<filtros atrações>"
set -eu
in="$1"; out="$2"; acc="$3"; att="$4"
mkdir -p "$out"
# shellcheck disable=SC2086 # os filtros são várias palavras de propósito
osmium tags-filter --overwrite "$in" $acc -o "$out/hospedagens.osm.pbf"
# shellcheck disable=SC2086
osmium tags-filter --overwrite "$in" $att -o "$out/atracoes.osm.pbf"
for f in hospedagens atracoes; do
  osmium export --overwrite "$out/$f.osm.pbf" -a type,id -f geojsonseq -x print_record_separator=false -o "$out/$f.geojsonseq"
done
wc -l "$out"/*.geojsonseq
