#!/bin/sh
# Executado pela imagem oficial do PostgreSQL só na PRIMEIRA subida (volume vazio), antes das migrações.
# Cria o usuário da aplicação (DB_APP_USERNAME) sem privilégio de dono e define os privilégios padrão para as
# tabelas que o Flyway (usuário dono, POSTGRES_USER) criar depois. Em banco já existente use
# scripts/docker/criar-usuario-aplicacao.sh. A senha vem do ambiente do container; nada é gravado em arquivo.
set -eu
if [ -z "${DB_APP_USERNAME:-}" ] || [ -z "${DB_APP_PASSWORD:-}" ]; then
  echo "DB_APP_USERNAME/DB_APP_PASSWORD não definidos: a aplicação usará o usuário dono (não recomendado)."
  exit 0
fi
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
     -v app="$DB_APP_USERNAME" -v senha="$DB_APP_PASSWORD" -v dono="$POSTGRES_USER" -v banco="$POSTGRES_DB" <<'SQL'
SELECT format('CREATE ROLE %I LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT', :'app', :'senha')
 WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'app') \gexec
SELECT format('ALTER ROLE %I PASSWORD %L', :'app', :'senha') \gexec
SELECT format('GRANT CONNECT ON DATABASE %I TO %I', :'banco', :'app') \gexec
SELECT format('GRANT USAGE ON SCHEMA public TO %I', :'app') \gexec
SELECT format('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO %I', :'app') \gexec
SELECT format('GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO %I', :'app') \gexec
SELECT format('GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO %I', :'app') \gexec
SELECT format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO %I', :'dono', :'app') \gexec
SELECT format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO %I', :'dono', :'app') \gexec
SELECT format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO %I', :'dono', :'app') \gexec
-- Históricos imutáveis: sem UPDATE/DELETE para a aplicação (o trigger da V2 também recusa).
SELECT format('REVOKE UPDATE, DELETE, TRUNCATE ON %I FROM %I', t, :'app')
  FROM unnest(ARRAY['tb_auditoria']) t WHERE to_regclass('public.' || t) IS NOT NULL \gexec
-- Tabelas que a aplicação só lê : histórico de migrações.
SELECT format('REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON %I FROM %I', t, :'app')
  FROM unnest(ARRAY['flyway_schema_history']) t
 WHERE to_regclass('public.' || t) IS NOT NULL \gexec
-- A aplicação só conecta no próprio banco: sem acesso aos bancos de sistema e sem tabelas temporárias.
REVOKE CONNECT ON DATABASE postgres FROM PUBLIC;
REVOKE CONNECT ON DATABASE template1 FROM PUBLIC;
SELECT format('REVOKE TEMPORARY ON DATABASE %I FROM PUBLIC', :'banco') \gexec
SQL
echo "Usuário da aplicação \"$DB_APP_USERNAME\" pronto (sem privilégio de dono)."
