#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
temp_dir="$(mktemp -d)"
trap 'rm -rf "$temp_dir"' EXIT
pnpm exec tsc --target ES2022 --module commonjs --lib ES2022,DOM --skipLibCheck \
  --outDir "$temp_dir/build" src/lib/sheet-music-scanner.ts src/lib/composer-audio.ts
export SCANNER_BUILD="$temp_dir/build/sheet-music-scanner.js"
export COMPOSER_AUDIO_BUILD="$temp_dir/build/composer-audio.js"
sample="../../attached_assets/0_IMG_2584_1795958657245.jpeg"
if command -v magick >/dev/null && test -f "$sample"; then
  magick "$sample" -auto-orient -resize '1800x1800>' "$temp_dir/score.png"
  magick "$temp_dir/score.png" -depth 8 "RGBA:$temp_dir/score.rgba"
  export SCORE_RGBA="$temp_dir/score.rgba"
fi
node --test tests/sheet-scanner.test.cjs tests/composer-audio.test.cjs
