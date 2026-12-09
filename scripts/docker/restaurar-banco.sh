#!/usr/bin/env bash
# Restaura um dump (formato custom do pg_dump) no banco do container "db".
# Uso (na raiz do projeto):  scripts/docker/restaurar-banco.sh arquivo.dump
#
# ATENÇÃO: substitui o conteúdo atual do banco. Por segurança o script:
#   1. exige a confirmação digitada "RESTAURAR";
#   2. faz antes um backup do estado atual (scripts/docker/backup-banco.sh);
#   3. para só a API, recria o banco vazio e restaura o dump (o volume e o container do banco continuam).
# Serve também para trazer o banco atual (fora do Docker) para o container: gere o dump com
#   pg_dump -U postgres -h localhost -d missoes -Fc -f missoes.dump
set -euo pipefail
# COMPOSE: como chamar o Docker Compose. Padrão: o compose da pasta atual. No Coolify, aponte para o projeto dele
# (ver docs/PLANO-HOSPEDAGEM-COOLIFY.md), ex.: COMPOSE="docker compose -p <uuid> -f /data/coolify/applications/<uuid>/docker-compose.yaml"
COMPOSE="${COMPOSE:-docker compose}"

ARQUIVO="${1:?Informe o arquivo .dump}"
[ -f "$ARQUIVO" ] || { echo "Arquivo não encontrado: $ARQUIVO" >&2; exit 1; }

$COMPOSE exec -T db pg_restore -l < "$ARQUIVO" > /dev/null || { echo "Não é um dump válido." >&2; exit 1; }

read -r -p "Isso substitui os dados atuais do banco pelos de $ARQUIVO. Digite RESTAURAR para continuar: " RESPOSTA
[ "$RESPOSTA" = "RESTAURAR" ] || { echo "Cancelado."; exit 1; }

"$(dirname "$0")/backup-banco.sh" backups/antes-da-restauracao

$COMPOSE stop backend
# O banco é recriado vazio antes da restauração: um dump de uma versão anterior (ex.: V10) não pode
# conviver com tabelas de migrações mais novas, senão o Flyway falha ao reaplicá-las.
$COMPOSE exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres -c "DROP DATABASE IF EXISTS \"$POSTGRES_DB\" WITH (FORCE)" -c "CREATE DATABASE \"$POSTGRES_DB\""'
# --no-owner: o dono passa a ser o usuário do container.
$COMPOSE exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner --exit-on-error' < "$ARQUIVO"
$COMPOSE start backend
echo "Restaurado. A API aplica as migrações pendentes (Flyway) ao subir; acompanhe: docker compose logs -f backend"
