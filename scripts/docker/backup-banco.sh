#!/usr/bin/env bash
# Backup do banco do container "db" (pg_dump no formato custom, conferido com pg_restore -l).
# Uso (na raiz do projeto):  scripts/docker/backup-banco.sh [pasta-de-destino]
# Não para nada: o pg_dump lê um retrato consistente com o sistema no ar.
set -euo pipefail
# COMPOSE: como chamar o Docker Compose. Padrão: o compose da pasta atual. No Coolify, aponte para o projeto dele
# (ver docs/PLANO-HOSPEDAGEM-COOLIFY.md), ex.: COMPOSE="docker compose -p <uuid> -f /data/coolify/applications/<uuid>/docker-compose.yaml"
COMPOSE="${COMPOSE:-docker compose}"

DESTINO="${1:-backups}"
mkdir -p "$DESTINO"
ARQUIVO="$DESTINO/missoes_$(date +%Y%m%d_%H%M%S).dump"

# Usuário e banco vêm do próprio container (sem senha na linha de comando).
$COMPOSE exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$ARQUIVO"

# Confere se o arquivo é um dump válido e não vazio.
$COMPOSE exec -T db pg_restore -l < "$ARQUIVO" > /dev/null
TAMANHO=$(wc -c < "$ARQUIVO")
if [ "$TAMANHO" -lt 1024 ]; then
  echo "ERRO: backup muito pequeno ($TAMANHO bytes): $ARQUIVO" >&2
  exit 1
fi
echo "Backup conferido: $ARQUIVO ($TAMANHO bytes)"
