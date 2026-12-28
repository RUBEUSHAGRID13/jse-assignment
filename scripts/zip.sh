#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ARCHIVE_NAME="mini-ecommerce-checkout.zip"
ARCHIVE_PATH="$ROOT/$ARCHIVE_NAME"

cd "$ROOT"
rm -f "$ARCHIVE_PATH"

zip -r "$ARCHIVE_PATH" . \
  -x "node_modules/*" \
  -x "*/node_modules/*" \
  -x ".next/*" \
  -x "*/.next/*" \
  -x ".git/*" \
  -x "*/.git/*" \
  -x "coverage/*" \
  -x "*.db" \
  -x "*.db-journal" \
  -x "*.db-wal" \
  -x "*.db-shm" \
  -x ".env" \
  -x ".env.local" \
  -x ".env.*.local" \
  -x "*.zip" \
  -x "*.tsbuildinfo" \
  -x "src/generated/*" \
  -x "*/src/generated/*" \
  -x ".DS_Store"

SIZE_BYTES="$(wc -c < "$ARCHIVE_PATH" | tr -d ' ')"
SIZE_MB="$(awk -v bytes="$SIZE_BYTES" 'BEGIN { printf "%.2f", bytes / 1024 / 1024 }')"

echo "Created $ARCHIVE_NAME (${SIZE_MB} MB)"

if [ "$SIZE_BYTES" -ge 10485760 ]; then
  echo "Archive is 10 MB or larger; remove extra assets before submitting." >&2
  exit 1
fi
