# Sistema de Gestão do Departamento de Missões — IEADPE Filial Caruaru

Plataforma para a coordenação do Departamento de Missões da Assembleia de Deus em Pernambuco, Filial Caruaru, gerenciar
agentes missionários, talões de contribuição, prestações de contas, relatórios e auditoria, substituindo as planilhas.

> **Situação (10/12/2026): Fases 1, 2 e 3 concluídas.** Fase 3: prestações de contas (Contribuições; sem estorno — lançamento errado é excluído e lançado de novo),
> painel com indicadores e gráficos, cinco relatórios em tela, PDF e Excel, e na área do agente Minhas contribuições e
> Meu histórico.
>
> **Fases 1 e 2:** Fase 1: estrutura, segurança, perfis, login, layout
> institucional, gestão de usuários, trilha de auditoria e Docker. Fase 2: áreas e congregações (tela Áreas e Congregações; toda congregação pertence a uma área),
> agentes missionários (com acesso opcional), talões (cadastro em lote, entrega, transferência, devolução, finalização,
> linha do tempo e extrato em PDF) e a área do agente (Meu painel, Meus talões, Meu cadastro). Próxima fase:
> importação de planilhas e e-mail (4). Design e plano: [`docs/superpowers`](docs/superpowers).

## Perfis

ADMIN, PASTOR, COORDENACAO e FINANCEIRO (administrativos, com acesso idêntico) e AGENTE (somente os próprios dados).
Toda autorização é feita no backend: ver [matriz de permissões](docs/MATRIZ-PERMISSOES.md).

## Arquitetura

```
Navegador ──► frontend (nginx) ──► /missoes/ ──► backend (Spring Boot 4.2) ──► PostgreSQL 17
                                                                         └──► Redis 7.4
```

| Camada | Tecnologias |
|---|---|
| Backend | Java 21, Spring Boot 4.2.0 (Web MVC, Security, Data JPA, Validation, Actuator, Data Redis), Flyway, jjwt 0.12.6, springdoc 3.2.1, specification-arg-resolver 4.2.1 |
| Frontend | React 19, TypeScript, Vite 8, TanStack Query/Table, Tailwind CSS 4, react-hook-form + zod, Vitest |
| Infra | Docker Compose, nginx 1.30, PostgreSQL 17.12, Redis 7.4.9, Caddy (HTTPS opcional) |

Padrões técnicos herdados do projeto de referência Bruno Cestas Básicas (linha Spring Boot 4.2).

## Estrutura

| Caminho | Conteúdo |
|---|---|
| `backend/` | API ([README](backend/README.md)) |
| `frontend/` | SPA ([README](frontend/README.md)) |
| `docker-compose*.yml`, `scripts/docker/`, `infra/` | implantação, backup e restauração ([guia](docs/OPERACAO_DOCKER.md)) |
| `docs/` | [contrato da API](docs/CONTRATO_API.md), [permissões](docs/MATRIZ-PERMISSOES.md), [operação](docs/OPERACAO_DOCKER.md), design e planos |

## Executar com Docker

```bash
cp .env.example .env          # preencha senhas, JWT_SECRET e o primeiro ADMIN
docker compose up -d --build
docker compose ps             # tudo "healthy"
```

Abra `http://localhost:<APP_PORT>` e entre com `ADMIN_LOGIN`/`ADMIN_SENHA`.

### E-mail (opcional)

O "Esqueceu a senha?" usa SMTP. Preencha no `.env` `MAIL_HOST`, `MAIL_PORT` (587),
`MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM`, `MAIL_SMTP_AUTH`, `MAIL_STARTTLS` e confira `APP_PUBLIC_URL` (vai no
link de redefinição). Sem `MAIL_HOST` o sistema funciona normalmente: o login continua orientando a falar com a
coordenação. (Os relatórios não são mais enviados por e-mail: saem em PDF, para imprimir, e em Excel.)

## Desenvolvimento

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d db redis   # banco e Redis locais
cd backend && ./mvnw spring-boot:run      # com as variáveis de backend/.env.example (perfil dev)
cd frontend && pnpm install && pnpm dev   # http://localhost:5173 (proxy /missoes → :8088)
```

## Testes

| Onde | Comando | Situação (09/12/2026) |
|---|---|---|
| Backend | `cd backend && ./mvnw clean verify -Ddependency-check.skip=true` | 206 testes, 0 falhas; SpotBugs/FindSecBugs e PMD sem achados altos |
| Frontend | `cd frontend && pnpm verificar` | typecheck, lint e 249 testes, 0 falhas |

Os testes de integração do backend usam PostgreSQL e Redis reais em contêiner (Testcontainers; exige Docker).

## Pendências com a coordenação

Ver a seção 13 do [documento de design](docs/superpowers/specs/2026-12-09-sistema-missoes-design.md): planilhas atuais,
definição dos indicadores, lista de áreas e congregações, logotipos oficiais autorizados e conta de e-mail.
