#!/usr/bin/env bash
# Despliega un commit en un ambiente del VPS. Lo llama GitHub Actions por SSH:
#   ssh deploy@vps 'bash -s -- staging <commit>' < deploy/deploy.sh
# Antes de migrar guarda una copia de la base. Si la versión nueva no responde,
# vuelve sola a la anterior.
set -euo pipefail

ENVIRONMENT="${1:?Uso: deploy.sh <staging|production> <commit>}"
COMMIT="${2:?Falta el commit a desplegar}"
case "$ENVIRONMENT" in
  staging | production) ;;
  *) echo "Ambiente inválido: $ENVIRONMENT" >&2; exit 1 ;;
esac

BASE="${MAFER_HOME:-/opt/mafer}/$ENVIRONMENT"
REPO="$BASE/repo"
ENV_FILE="$BASE/.env"
BACKUPS="$BASE/backups"
mkdir -p "$BACKUPS"

set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

compose() {
  docker compose -p "mafer-$ENVIRONMENT" -f "$REPO/deploy/docker-compose.yml" --env-file "$ENV_FILE" "$@"
}

healthy() {
  for _ in $(seq 1 ${HEALTH_TRIES:-30}); do
    if curl -fsS "http://127.0.0.1:$WEB_PORT/api/health" | grep -q '"db":"ok"'; then
      return 0
    fi
    sleep 2
  done
  return 1
}

up() {
  export APP_VERSION="${1:0:7}"
  git -C "$REPO" checkout --quiet --detach "$1"
  compose build --pull
  compose up -d --wait db
  compose run --rm --no-deps api npx prisma migrate deploy
  compose up -d --wait --remove-orphans
}

git -C "$REPO" fetch --quiet origin
PREVIOUS="$(git -C "$REPO" rev-parse HEAD)"

if compose ps --status running --services 2>/dev/null | grep -qx db; then
  STAMP="$(date +%Y%m%d-%H%M%S)"
  compose exec -T db pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB" | gzip >"$BACKUPS/pre-deploy-$STAMP.sql.gz"
  echo "Copia previa: $BACKUPS/pre-deploy-$STAMP.sql.gz"
fi

echo "Desplegando ${COMMIT:0:7} en $ENVIRONMENT (antes: ${PREVIOUS:0:7})"
if up "$COMMIT" && healthy; then
  docker image prune -f >/dev/null
  echo "OK: $ENVIRONMENT en ${COMMIT:0:7}"
  exit 0
fi

echo "La versión nueva no responde. Volviendo a ${PREVIOUS:0:7}…" >&2
if up "$PREVIOUS" && healthy; then
  echo "Se restauró ${PREVIOUS:0:7}." >&2
fi
exit 1
