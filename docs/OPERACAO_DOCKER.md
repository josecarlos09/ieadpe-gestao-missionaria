# Operação com Docker — Sistema de Missões IEADPE Caruaru

Guia para subir, acompanhar, atualizar, fazer backup e restaurar o sistema. Padrão herdado do projeto de referência
Bruno Cestas Básicas.

## 1. Arquitetura

```
Navegador ──HTTP(S)──► [Caddy opcional, HTTPS] ──► frontend (nginx :8080)
                                                   ├─ /          → SPA React (arquivos estáticos)
                                                   └─ /missoes/  → backend (Spring Boot :8088)
                                                                    ├─► db (PostgreSQL 17)
                                                                    └─► redis (Redis 7.4)
```

- Único ponto de entrada: o nginx publica `APP_PORT`. Banco e Redis não têm porta publicada.
- Redes: `borda` (nginx ↔ API, `172.40.10.0/24`, nginx em `172.40.10.10`, Caddy em `172.40.10.20`) e `dados`
  (API ↔ banco e Redis, `internal`, sem saída para a internet).
- A API conecta com o usuário só-DML (`DB_APP_USERNAME`); o Flyway migra com o dono do esquema (`DB_USERNAME`).
- A trilha de auditoria (`tb_auditoria`) é somente inserção: um trigger recusa alteração e exclusão para qualquer usuário.
- Redis guarda só os contadores do limite de login (sem persistência). Fora do ar, a API usa o PostgreSQL e a saúde
  das dependências fica `DEGRADADO` (HTTP 200).

## 2. Arquivos

| Arquivo | Para quê |
|---|---|
| `docker-compose.yml` | db, redis, backend e frontend (base e produção) |
| `docker-compose.dev.yml` | desenvolvimento: publica PostgreSQL (`127.0.0.1:15433`) e Redis (`127.0.0.1:16380`) |
| `docker-compose.https.yml` | acrescenta o Caddy com HTTPS automático (`infra/caddy/Caddyfile`) |
| `scripts/docker/initdb/` | cria o usuário da aplicação na primeira subida do banco |
| `scripts/docker/backup-banco.sh` | backup conferido (`pg_dump -Fc`) em `backups/` |
| `scripts/docker/restaurar-banco.sh` | restauração (pede a palavra `RESTAURAR` e faz backup antes) |
| `scripts/docker/atualizar.sh` | atualização com backup prévio |
| `scripts/docker/criar-usuario-aplicacao.sh` | cria ou ajusta o usuário da aplicação num banco que já existe |

## 3. Variáveis de ambiente (`.env`)

Copie `.env.example` para `.env` e preencha. O `.env` nunca vai para o Git.

| Variável | Obrigatória | Observação |
|---|---|---|
| `DB_PASSWORD`, `DB_APP_PASSWORD` | sim | senhas fortes (`openssl rand -base64 48`) |
| `REDIS_PASSWORD` | sim | |
| `JWT_SECRET` | sim | Base64 com pelo menos 32 bytes (`openssl rand -base64 64`) |
| `ADMIN_LOGIN`, `ADMIN_NOME`, `ADMIN_SENHA` | na 1ª subida | criam o primeiro ADMIN se não houver ADMIN ativo; senha fraca interrompe a subida; remova depois |
| `APP_PORT`, `APP_PUBLIC_URL` | não | porta publicada e endereço público (CORS) |
| `DOMINIO` | com HTTPS | domínio apontado para o servidor |

Valores com espaço vão entre aspas (`ADMIN_NOME="Coordenação de Missões"`).

## 4. Subir, parar e acompanhar

```bash
docker compose up -d --build        # sobe tudo
docker compose ps                   # db, redis, backend e frontend "healthy"
docker compose logs -f backend      # acompanhar a API
docker compose down                 # parar (os dados ficam no volume missoes_dados-postgres)
```

> **Nunca** use `docker compose down -v` nem `docker volume prune`: apagam o banco.

## 5. Saúde

| URL (via nginx) | Significado |
|---|---|
| `/saude` | nginx respondendo |
| `/missoes/actuator/health/liveness` | processo da API vivo (healthcheck do Docker) |
| `/missoes/actuator/health/readiness` | API pronta: inclui o PostgreSQL (use no monitor externo) |
| `/missoes/actuator/health/dependencias` | PostgreSQL e Redis; detalhes só para perfis administrativos |

## 6. Backup e restauração

```bash
scripts/docker/backup-banco.sh                  # gera backups/missoes_AAAAMMDD_HHMMSS.dump e confere o arquivo
scripts/docker/restaurar-banco.sh backups/<arquivo>.dump
```

Recomendação: backup diário agendado (cron/agendador do Windows) e cópia para fora do servidor. Teste de restauração
feito em 09/12/2026: dump restaurado em banco separado, com as mesmas contagens de `tb_usuario` e `tb_auditoria`.

## 7. Atualização e volta

```bash
git pull
scripts/docker/atualizar.sh        # backup, build e subida; as migrações do Flyway rodam na subida da API
```

Para voltar a uma versão anterior: suba a imagem anterior (`APP_VERSION`) e, se a migração nova tiver alterado dados,
restaure o backup feito pela atualização.

## 8. Acesso pela internet (HTTPS)

Servidor com IP público, `DOMINIO` apontado no DNS, portas 80 e 443 liberadas. No `.env`: `APP_BIND=127.0.0.1`,
`APP_PUBLIC_URL=https://<DOMINIO>`. Depois:

```bash
docker compose -f docker-compose.yml -f docker-compose.https.yml up -d --build
```

## 9. Verificação ponta a ponta (09/12/2026)

- Os quatro containers `healthy`; login do ADMIN inicial via nginx (200), `/usuarios/me` (200), sem token (401).
- Swagger fechado em produção (`/missoes/v3/api-docs` → 404).
- Cabeçalhos de segurança no nginx: CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`.
- Banco e Redis sem porta no host; API conectada como `missoes_app`, que não consegue apagar tabelas nem alterar a auditoria.
- Navegador: login, criação de um AGENTE pela tela, entrada como AGENTE (vê só Meus dados).
