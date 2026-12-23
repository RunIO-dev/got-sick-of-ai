#!/usr/bin/env bash
# Draws the icon (a speech bubble with "AI" crossed out) with ImageMagick.
# The PNGs are committed, so you only need this when you change the icon.
set -euo pipefail
cd "$(dirname "$0")/../src/icons"
for s in 16 32 48 128; do
  convert -size 512x512 xc:none \
    -fill '#16181d' -draw "roundrectangle 24,24 488,488 110,110" \
    -fill '#ffffff' -font DejaVu-Sans-Bold -pointsize 230 -gravity center -annotate +0+10 'AI' \
    -stroke '#e5484d' -strokewidth 56 -fill none -draw "circle 256,256 256,70" \
    -draw "line 125,125 387,387" \
    -resize "${s}x${s}" "icon-${s}.png"
done
