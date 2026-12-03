#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

# Build into a temporary directory so failed conversions cannot leave partial assets.
assets=riyadh-decor/assets
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/gallery"
for source in "$assets"/*.jpg; do
    name=${source##*/}
    variant="$work/gallery/${name%.jpg}-480.webp"
    cwebp -quiet -q 76 -m 4 -resize 480 0 "$source" -o "$variant"
    if [[ $(wc -c < "$variant") -ge $(wc -c < "$source") ]]; then
        rm "$variant"
    fi
done
rm -rf "$assets/gallery-optimized"
mv "$work/gallery" "$assets/gallery-optimized"
