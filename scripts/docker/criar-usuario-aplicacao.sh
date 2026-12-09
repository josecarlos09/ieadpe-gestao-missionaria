#!/usr/bin/env bash
# Cria (ou atualiza a senha e os privilégios do) usuário da aplicação num banco JÁ existente, usando o mesmo script
# da primeira subida. Uso (raiz do projeto, com DB_APP_USERNAME e DB_APP_PASSWORD no .env):
#   scripts/docker/criar-usuario-aplicacao.sh && docker compose up -d backend
# Idempotente. A senha vai pelo ambiente do container (não aparece na linha de comando).
set -euo pipefail
# COMPOSE: como chamar o Docker Compose. Padrão: o compose da pasta atual. No Coolify, aponte para o projeto dele
# (ver docs/PLANO-HOSPEDAGEM-COOLIFY.md), ex.: COMPOSE="docker compose -p <uuid> -f /data/coolify/applications/<uuid>/docker-compose.yaml"
COMPOSE="${COMPOSE:-docker compose}"
cd "$(dirname "$0")/../.."
export MSYS_NO_PATHCONV=1   # Git Bash no Windows: não converter o caminho de dentro do container
$COMPOSE exec -T db sh /docker-entrypoint-initdb.d/01-usuario-aplicacao.sh
