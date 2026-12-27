#!/usr/bin/env bash
# Rebuilds the small font files in src/fonts from the originals in github.com/google/fonts.
# Only needed when a new weight or character is wanted.
#
#   pip install fonttools brotli && bash scripts/build-fonts.sh
#
# Body text in Hindi, Marathi, Bengali, Tamil and Telugu uses the phone's own font;
# only headlines in those scripts download one.
set -euo pipefail
OUT="$(cd "$(dirname "$0")/.." && pwd)/src/fonts"
SRC="https://raw.githubusercontent.com/google/fonts/main/ofl"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
cd "$TMP"

LATIN="U+20-7E,U+A0-FF,U+131,U+152-153,U+2BC,U+2C6,U+2DA,U+2DC,U+2010-2015,U+2018-201E,U+2020-2022,U+2026,U+2032-2033,U+2039-203A,U+20B9,U+2122,U+2190-2193,U+2212,U+2215,U+2264-2265,U+2605,U+2713"
LATIN_FEATURES="kern,liga,calt,ccmp,locl,mark,mkmk,lnum,tnum,pnum,case"
INDIC="U+964-965,U+200C-200D,U+25CC"

get() { curl -sfL -o "$1.ttf" "$SRC/$2"; }
subset() { pyftsubset "$1" --unicodes="$2" --layout-features="$3" --no-hinting --flavor=woff2 --output-file="$OUT/$4.woff2"; }

get archivo "archivo/Archivo%5Bwdth,wght%5D.ttf"
fonttools varLib.instancer archivo.ttf wdth=74 wght=800 -q -o display.ttf
fonttools varLib.instancer archivo.ttf wdth=80 wght=900 -q -o stamp.ttf
subset display.ttf "$LATIN" "$LATIN_FEATURES" display
subset stamp.ttf "$LATIN" "$LATIN_FEATURES" stamp

get schibsted "schibstedgrotesk/SchibstedGrotesk%5Bwght%5D.ttf"
fonttools varLib.instancer schibsted.ttf wght=400:700 -q -o text.ttf
subset text.ttf "$LATIN" "$LATIN_FEATURES" text

for weight in Regular:400 Medium:500; do
  get mono "ibmplexmono/IBMPlexMono-${weight%%:*}.ttf"
  # "Plex" is a reserved name, so a cut-down copy has to be called something else.
  python3 - <<'PY'
from fontTools.ttLib import TTFont
f = TTFont("mono.ttf")
for r in f["name"].names:
    if r.nameID in (1, 3, 4, 6, 16, 18):
        r.string = "SaarthiMono" if r.nameID == 6 else "Saarthi Mono"
f.save("mono-named.ttf")
PY
  subset mono-named.ttf "$LATIN" "$LATIN_FEATURES" "mono-${weight##*:}"
done

for script in Devanagari:900-97F Bengali:980-9FF Tamil:B80-BFF Telugu:C00-C7F; do
  name="${script%%:*}"; low="${name,,}"
  get "$low" "notosans$low/NotoSans$name%5Bwdth,wght%5D.ttf"
  fonttools varLib.instancer "$low.ttf" wdth=76 wght=800 -q -o "$low-d.ttf"
  subset "$low-d.ttf" "U+${script##*:},$INDIC" "*" "display-$low"
done
ls -l "$OUT"
