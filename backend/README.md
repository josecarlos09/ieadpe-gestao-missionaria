# API — Sistema de Missões IEADPE Caruaru

Spring Boot 4.2.0 (Java 21), PostgreSQL 17, Redis 7.4. Contexto `/missoes`, porta `8088`.

## Estrutura

Pacote `Api.Missoes`, mesma organização do projeto de referência Bruno Cestas Básicas:

| Pacote | Responsabilidade |
|---|---|
| `controllers` | endpoints REST (sem regra de negócio) |
| `services`, `services.impl` | regras de negócio e transações |
| `repositorys` | acesso a dados (Spring Data JPA) |
| `models` | entidades JPA |
| `dtos` | entrada (`*RecordDto`) e saída (`*ResponseDto`) da API; entidades nunca são expostas |
| `specifications` | filtros dinâmicos das listagens (`SpecificationsTemplate`) |
| `configs`, `configs.security`, `configs.saude`, `configs.observabilidade` | segurança, JWT, limite de login, saúde, logs |
| `exceptions` | `GlobalExceptionHandler` e exceções de domínio |
| `validates` | validações Bean Validation próprias |
| `documents` | OpenAPI (e, nas próximas fases, PDF e Excel) |

## Variáveis de ambiente

Modelo em [`.env.example`](.env.example). Obrigatórias: `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`
(Base64, pelo menos 32 bytes: `openssl rand -base64 64`). Primeiro acesso: `ADMIN_LOGIN`, `ADMIN_NOME`, `ADMIN_SENHA`
criam o primeiro ADMIN se ainda não houver nenhum ativo (senha fraca interrompe a subida).

## Executar

```bash
export DB_URL=jdbc:postgresql://localhost:5432/missoes DB_USERNAME=postgres DB_PASSWORD=... JWT_SECRET=... \
       ADMIN_LOGIN=admin ADMIN_NOME="Administrador" ADMIN_SENHA=... SPRING_PROFILES_ACTIVE=dev
./mvnw spring-boot:run
```

Swagger (somente com `SWAGGER_ENABLED=true`): `http://localhost:8088/missoes/swagger-ui/index.html`.

## Migrações

Flyway, em `src/main/resources/db/migration`:

| Versão | Conteúdo |
|---|---|
| V1 | extensões (`pgcrypto`, `unaccent`, `pg_trgm`) e `f_sem_acento` |
| V2 | `tb_usuario`, `tb_sessao_encerrada`, `tb_tentativa_login`, `tb_auditoria` (somente inserção, por trigger) |

## Testes

```bash
./mvnw clean verify -Ddependency-check.skip=true   # testes + SpotBugs/FindSecBugs + PMD
```

Os testes de integração sobem PostgreSQL 17 e Redis 7.4 reais com Testcontainers (requer Docker). Sem rede para o
NVD, use `-Ddependency-check.skip=true`; com `NVD_API_KEY` definida, o OWASP Dependency-Check também roda.

Situação em 09/12/2026 (Fase 1): **206 testes, 0 falhas**, análise estática sem achados de prioridade alta.

| Área | Testes principais |
|---|---|
| Esquema | `EsquemaBancoTest`, `UsuarioRepositoryTest` |
| Erros | `GlobalExceptionHandlerTest`, `RequisicaoIdFilterTest` |
| JWT e filtro | `TokenJwtTest`, `TokenJwtExpiracaoTest`, `AutenticacaoJwtFilterTest`, `UsuarioDetailsImplTest` |
| Autenticação | `AutenticacaoControllerTest` (login válido, senha inválida, inativo, sessão expirada, logout, troca de senha) |
| Limite de login e saúde | `LimiteTentativasLoginTest`, `LimiteTentativasBancoIntegracaoTest`, `RedisIntegracaoTest`, `RedisForaIntegracaoTest`, `SaudeIndicadoresTest` |
| Usuários | `UsuarioControllerTest`, `UltimoAdminConcorrenciaTest`, `CargaInicialConfigTest` |
| Auditoria | `AuditoriaControllerTest` |
| Permissões | `MatrizPermissoesIntegracaoTest` (14 rotas × 5 perfis + sem token) |
| Contrato | `SpringDocTest`, `SwaggerFechadoEmProducaoTest` |
