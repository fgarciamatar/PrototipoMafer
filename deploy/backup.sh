#!/usr/bin/env bash
# Copia diaria de la base de producción. Se programa con cron (ver docs/vps.md):
#   15 3 * * * /opt/mafer/production/repo/deploy/backup.sh >> /opt/mafer/production/backups/backup.log 2>&1
# Guarda 14 días en el VPS. Si RCLONE_REMOTE está definido en el .env, sube además
# una copia fuera del VPS (Object Storage de Contabo, Google Drive, etc.).
set -euo pipefail

ENVIRONMENT="${1:-production}"
BASE="${MAFER_HOME:-/opt/mafer}/$ENVIRONMENT"
ENV_FILE="$BASE/.env"
BACKUPS="$BASE/backups"
KEEP_DAYS="${KEEP_DAYS:-14}"
mkdir -p "$BACKUPS"

set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

FILE="$BACKUPS/mafer-$(date +%Y%m%d-%H%M%S).sql.gz"
docker compose -p "mafer-$ENVIRONMENT" -f "$BASE/repo/deploy/docker-compose.yml" --env-file "$ENV_FILE" \
  exec -T db pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB" | gzip >"$FILE"

# Una copia vacía o corrupta no sirve: se verifica antes de rotar las viejas.
gzip -t "$FILE"
if [ "$(stat -c %s "$FILE")" -lt 100 ]; then
  echo "Copia demasiado chica, revisar: $FILE" >&2
  exit 1
fi

# Rotación: quedan las copias diarias de los últimos KEEP_DAYS días.
find "$BACKUPS" -maxdepth 1 -name 'mafer-*.sql.gz' -mtime +"$KEEP_DAYS" -delete

if [ -n "${RCLONE_REMOTE:-}" ]; then
  rclone copy "$FILE" "$RCLONE_REMOTE"
fi

echo "$(date -Is) OK $FILE"
