#!/usr/bin/env bash
# Makes the web copies of the generated originals: 1600 px, JPEG quality 82 (macOS sips).
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p images
for f in originals/*.jpg; do
  sips -Z 1600 -s format jpeg -s formatOptions 82 "$f" --out "images/$(basename "$f")" >/dev/null
done
echo "images: $(ls images | wc -l | tr -d ' ')"
