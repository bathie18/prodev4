#!/usr/bin/env bash
# Installe la base PRODEV4 : ./database/00_installer.sh [nom_base]
set -euo pipefail
DB="${1:-prodev4}"
DIR="$(cd "$(dirname "$0")" && pwd)"
createdb "$DB" 2>/dev/null || echo "Base $DB déjà existante"
for f in "$DIR"/0[1-6]_*.sql; do
  echo ">> $(basename "$f")"
  psql -v ON_ERROR_STOP=1 -q -d "$DB" -f "$f"
done
echo "Base $DB prête."
