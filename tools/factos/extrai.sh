#!/usr/bin/env bash
# Unzips the newest base.gov contract file per year from ../relator/web/public/data/raw into .work/factos/c<year>.ndjson (compact rows).
set -e
cd "$(dirname "$0")/../.."
R=../relator/web/public/data/raw
mkdir -p .work/factos
for y in 2022 2023 2024 2025 2026; do
  f=$(ls -t $R/*contratos$y.zip | head -1)
  unzip -p "$f" | node tools/factos/extrai-contratos.mjs > .work/factos/c$y.ndjson &
done
wait
wc -l .work/factos/c*.ndjson
