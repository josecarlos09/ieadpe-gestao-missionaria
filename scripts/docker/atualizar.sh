#!/usr/bin/env bash
# Atualiza o sistema para uma nova versão, preservando o volume do banco.
# Uso (na raiz do projeto, com o código já na versão nova):  scripts/docker/atualizar.sh 2026.12.01
#
# Passos: backup → build das imagens com a etiqueta nova → troca dos containers (o banco não é recriado)
# → espera a API ficar saudável. Se a API não subir, volta as imagens anteriores (APP_VERSION antiga).
# As migrações do Flyway só avançam: voltar a imagem não desfaz uma migração já aplicada; para isso,
# restaure o backup feito no passo 1 (scripts/docker/restaurar-banco.sh).
set -euo pipefail

NOVA="${1:?Informe a etiqueta da nova versão, ex.: 2026.12.01}"
ANTERIOR=$(grep -E '^APP_VERSION=' .env | cut -d= -f2 || true)
ANTERIOR="${ANTERIOR:-local}"

echo "1/4 Backup do banco"
"$(dirname "$0")/backup-banco.sh" backups/antes-da-versao-"$NOVA"

echo "2/4 Build das imagens $NOVA (a versão $ANTERIOR continua no ar)"
APP_VERSION="$NOVA" docker compose build backend frontend

echo "3/4 Troca dos containers da API e do front (o banco e o volume ficam)"
APP_VERSION="$NOVA" docker compose up -d --no-deps backend frontend

echo "4/4 Aguardando a API ficar saudável"
for _ in $(seq 1 40); do
  ESTADO=$(docker inspect -f '{{.State.Health.Status}}' "$(docker compose ps -q backend)" 2>/dev/null || echo "?")
  if [ "$ESTADO" = "healthy" ]; then
    sed -i.bak -E "s/^APP_VERSION=.*/APP_VERSION=$NOVA/" .env && rm -f .env.bak
    echo "Versão $NOVA no ar (a anterior, $ANTERIOR, segue disponível para voltar)."
    exit 0
  fi
  sleep 5
done

echo "A API não ficou saudável. Voltando para a versão $ANTERIOR..." >&2
APP_VERSION="$ANTERIOR" docker compose up -d --no-deps backend frontend
docker compose logs --tail=80 backend >&2
exit 1
