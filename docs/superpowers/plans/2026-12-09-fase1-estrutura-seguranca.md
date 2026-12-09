# Fase 1 — Estrutura e Segurança: Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar a base de produção do Sistema de Missões: monorepo, API Spring Boot 4 com autenticação JWT, cinco perfis com autorização no backend, gestão de usuários, trilha de auditoria, frontend React com identidade institucional (login, layout, início), e execução completa em Docker Compose.

**Architecture:** Monorepo com `backend/` (Spring Boot 4.2.0, pacote `Api.Missoes`, contexto `/missoes`, porta 8088) e `frontend/` (SPA React em camadas domain/application/infrastructure/presentation), servidos por nginx como ponto único de entrada. PostgreSQL 17 com Flyway; Redis 7.4 para limite de login com queda para PostgreSQL. Cada peça transversal é portada do projeto de referência e adaptada, nunca reescrita do zero.

**Tech Stack:** Java 21, Spring Boot 4.2.0 (webmvc, security, data-jpa, flyway, validation, actuator, data-redis), jjwt 0.12.6, springdoc 3.2.1, specification-arg-resolver 4.2.1, Lombok, Micrometer Prometheus, Testcontainers; React 19, TypeScript 6, Vite 8, TanStack Query 5/Table 9, Tailwind 4, react-hook-form + zod, Vitest; Docker Compose, nginx 1.30, PostgreSQL 17.12, Redis 7.4.9.

**Spec:** `docs/superpowers/specs/2026-12-09-sistema-missoes-design.md`

**Referência (REF):** `C:\Users\Carlos\Desktop\cesta-basica-main` — backend em `backend/CestaBasica` (linha Boot 4.2.0), frontend em `frontend/`. "Portar" significa: copiar o arquivo da REF, trocar pacote `Api.CestaBasica` por `Api.Missoes`, remover tudo que é do domínio de cestas (fichas, clientes, estoque, contas, idempotência, entregador) e ajustar nomes de perfis conforme este plano.

## Global Constraints

- Java 21; Spring Boot `4.2.0`; mesmas versões de bibliotecas da REF (`specification.version` 4.2.1, `springdoc.version` 3.2.1, `jjwt.version` 0.12.6). Nenhuma biblioteca fora da REF nesta fase (POI, mail e Resilience4j entram nas Fases 3 e 4).
- Jackson 3 (`tools.jackson.*`), como na REF Boot 4.
- Pacote raiz `Api.Missoes`; subpacotes iguais à REF: `configs`, `configs.security`, `configs.observabilidade`, `configs.saude`, `controllers`, `documents`, `dtos`, `enums`, `exceptions`, `models`, `repositorys`, `services`, `services.impl`, `specifications`, `utils`, `validates`.
- Contexto da API `/missoes`; porta `8088`; fuso `America/Recife`.
- Perfis (enum `PerfilUsuario`): `ADMIN`, `PASTOR`, `COORDENACAO`, `FINANCEIRO`, `AGENTE`. Autoridade Spring = `"ROLE_" + perfil`. Administrativos = os quatro primeiros, com acesso idêntico.
- Erros sempre no formato `ErroRecordResponse(int codigoErro, String mensagemErro, Map<String,String> detalhesErro)`.
- Toda autorização validada no backend; o frontend só esconde o que o backend já nega.
- Valores monetários (fases seguintes): `NUMERIC(12,2)` / `BigDecimal`.
- Credenciais só por variáveis de ambiente; `.env` nunca versionado.
- Textos de interface, mensagens de erro, comentários e documentação em português; sem emojis.
- Logotipos oficiais NÃO são usados nesta fase (pendência P4): marca em texto "IEADPE — Filial Caruaru · Departamento de Missões".
- Nenhum dado fictício exibido como real: o Início mostra estados vazios honestos até a Fase 3.

## Review Focus

1. Token de sessão encerrada (logout) ou de usuário que trocou a senha/perfil/foi inativado: a próxima requisição deve responder 401 e o front voltar ao login com aviso — teste na Task 5 e Task 7.
2. Redis fora do ar durante o login: o login deve continuar funcionando com contadores no PostgreSQL e a saúde mostrar DEGRADADO, não DOWN — teste na Task 6.
3. Usuário administrativo tentando alterar o próprio perfil ou status, ou inativar/rebaixar o último ADMIN ativo (inclusive em duas requisições simultâneas): 403/409 — teste na Task 7.
4. Login digitado com maiúsculas ou espaços (" Maria.Silva "): deve autenticar o mesmo usuário; cadastro com login que só difere em caixa deve dar 409 — teste na Task 7.
5. Perfil AGENTE chamando qualquer rota administrativa diretamente (sem passar pela interface): 403 em todas — teste da matriz na Task 9.

---

## Estrutura de arquivos (Fase 1)

```
SAAS-Missões/
├─ .gitignore  .gitattributes  .env.example  README.md
├─ docker-compose.yml  docker-compose.dev.yml  docker-compose.https.yml
├─ infra/caddy/Caddyfile
├─ scripts/docker/{backup-banco.sh, restaurar-banco.sh, atualizar.sh, criar-usuario-aplicacao.sh, initdb/}
├─ docs/{MATRIZ-PERMISSOES.md, CONTRATO_API.md, OPERACAO_DOCKER.md, superpowers/...}
├─ backend/
│  ├─ pom.xml  mvnw  mvnw.cmd  .mvn/  Dockerfile  .dockerignore  .env.example  config/{spotbugs-exclusoes.xml, dependency-check-supressoes.xml}
│  └─ src/main/java/Api/Missoes/
│     ├─ MissoesApplication.java
│     ├─ configs/ (DateConfig, ResolverConfig, RedisConfig, CargaInicialConfig, EntradaSemCaractereNulFilter,
│     │           OrdenacaoSeguraInterceptor, SessoesEncerradasLimpezaAgendamento, TentativasLoginLimpezaAgendamento)
│     ├─ configs/security/ (WebSecurityConfigurations, TokenJwt, AutenticacaoJwtFilter, UsuarioDetailsImpl,
│     │           UsuarioDetailsServiceImpl, AutenticacaoEntryPointImpl, AccessDeniedHandlerImpl, OrigemValidaFilter,
│     │           SessoesEncerradas, LimiteTentativasLogin, ArmazenamentoTentativas{,Banco,Redis,Memoria}, Perfis)
│     ├─ configs/observabilidade/ (RequisicaoIdFilter, AuditoriaAutenticacaoListener)
│     ├─ configs/saude/ (BancoSaudeIndicator, RedisSaudeIndicator, StatusSaude, VerificacaoComPrazo)
│     ├─ controllers/ (AutenticacaoController, UsuarioController, AuditoriaController)
│     ├─ dtos/ (LoginRecordDto, JwtRecordDto, UsuarioRecordDto, UsuarioResponseDto, SenhaRecordDto, AuditoriaResponseDto, ResponsePageDto)
│     ├─ enums/ (PerfilUsuario, StatusUsuario, OperacaoAuditoria, ResultadoAuditoria)
│     ├─ exceptions/ (ErroRecordResponse, GlobalExceptionHandler, NotFoundException, RegraNegocioException,
│     │           DuplicidadeException, ConflitoEstadoException, PermissaoNegadaException, TentativasExcedidasException,
│     │           VersaoDesatualizadaException)
│     ├─ models/ (UsuarioModel, AuditoriaModel)
│     ├─ repositorys/ (UsuarioRepository, AuditoriaRepository)
│     ├─ services/ (UsuarioService, AuditoriaService) + services/impl/
│     ├─ specifications/ (SpecificationsTemplate, LikeSemAcento)
│     ├─ utils/ (TextoBusca)
│     └─ validates/ (SenhaConstraint, SenhaConstraintImpl, GruposValidacao)
│  └─ src/main/resources/ (application.yaml, application-dev.yaml, application-prod.yaml, db/migration/V1__..., V2__...)
│  └─ src/test/java/Api/Missoes/ (suporte/IntegracaoBase.java + testes por task)
└─ frontend/
   ├─ package.json  pnpm-lock.yaml  vite.config.ts  vitest.config.ts  tsconfig*.json  eslint.config.js  .prettierrc  index.html
   ├─ Dockerfile  docker/{nginx.conf, cabecalhos-seguranca.conf}
   └─ src/{domain, application, infrastructure, main, presentation, testes}
```

---

### Task 1: Monorepo e esqueleto do backend

**Files:**
- Create: `.gitignore`, `.gitattributes`, `backend/pom.xml`, `backend/mvnw`, `backend/mvnw.cmd`, `backend/.mvn/**`, `backend/config/spotbugs-exclusoes.xml`, `backend/config/dependency-check-supressoes.xml`, `backend/src/main/java/Api/Missoes/MissoesApplication.java`, `backend/src/main/resources/application.yaml`, `application-dev.yaml`, `application-prod.yaml`, `backend/.env.example`
- Test: `backend/src/test/java/Api/Missoes/suporte/IntegracaoBase.java`, `backend/src/test/java/Api/Missoes/MissoesApplicationTests.java`

**Interfaces:**
- Produces: `abstract class IntegracaoBase` (anotada `@SpringBootTest` + `@Testcontainers`, com `@ServiceConnection` para `PostgreSQLContainer("postgres:17.12-alpine")` e `GenericContainer("redis:7.4.9-alpine")` estáticos e reutilizados; define `JWT_SECRET` de teste e `REDIS_ENABLED=true` via `@DynamicPropertySource`). Todo teste de integração das tasks seguintes estende esta classe.

- [ ] **Step 1:** `git init` em `SAAS-Missões`; criar branch `fase-1`. `.gitignore` da REF + `.env`, `backups/`, `target/`, `node_modules/`, `dist/`.
- [ ] **Step 2:** Copiar `mvnw`, `mvnw.cmd`, `.mvn/` e `config/` da REF. Portar `pom.xml` da REF: `groupId` `Api`, `artifactId` `Missoes`, `name` `Missoes`, descrição do sistema missionário; manter properties, plugins de análise e dependências exceto nenhuma (todas servem à Fase 1). Testcontainers com `testcontainers-junit-jupiter`, `testcontainers-postgresql` e adicionar `org.testcontainers:testcontainers` para o Redis genérico.
- [ ] **Step 3:** Portar `application*.yaml` da REF com: `server.port ${SERVER_PORT:8088}`, `context-path: /missoes`, `spring.application.name: missoes`, `DB_URL` padrão `jdbc:postgresql://localhost:5432/missoes`, logger `Api.Missoes`, roles de saúde `ADMIN,PASTOR,COORDENACAO,FINANCEIRO`, `aplicacao.admin-inicial.{login,nome,senha}` ← `${ADMIN_LOGIN:}`, `${ADMIN_NOME:}`, `${ADMIN_SENHA:}`. Remover blocos `vendas`, `contas`, `idempotencia`, `adm-inicial`, `gerente-inicial`. CORS padrão só `http://localhost:5173,http://127.0.0.1:5173`.
- [ ] **Step 4:** Escrever `MissoesApplicationTests extends IntegracaoBase` com `contextoSobe()` (apenas `assertThat(contexto).isNotNull()`) e `migracoesAplicadas()` (consulta `flyway_schema_history` com `JdbcTemplate`, espera ao menos 1 linha `success = true`).
- [ ] **Step 5:** Rodar `./mvnw -q test -Dtest=MissoesApplicationTests -Danalise.skip=true`. Esperado: FAIL (sem migração / sem classe principal).
- [ ] **Step 6:** Criar `MissoesApplication` (`@SpringBootApplication`, `@EnableScheduling`) e a migração `V1__extensoes.sql` com `CREATE EXTENSION IF NOT EXISTS unaccent; CREATE EXTENSION IF NOT EXISTS pgcrypto;` e a função imutável `f_unaccent(text)` da REF (V13).
- [ ] **Step 7:** Rodar o mesmo comando. Esperado: PASS (2 testes).
- [ ] **Step 8:** Commit `chore: esqueleto do monorepo e do backend Spring Boot 4.2`.

### Task 2: Esquema de usuários, sessões, tentativas e auditoria

**Files:**
- Create: `backend/src/main/resources/db/migration/V2__usuarios_sessoes_auditoria.sql`
- Create: `enums/PerfilUsuario.java`, `enums/StatusUsuario.java`, `enums/OperacaoAuditoria.java`, `enums/ResultadoAuditoria.java`, `models/UsuarioModel.java`, `models/AuditoriaModel.java`, `repositorys/UsuarioRepository.java`, `repositorys/AuditoriaRepository.java`
- Test: `backend/src/test/java/Api/Missoes/repositorys/UsuarioRepositoryTest.java`, `.../EsquemaBancoTest.java`

**Interfaces:**
- Produces:
  - `enum PerfilUsuario { ADMIN, PASTOR, COORDENACAO, FINANCEIRO, AGENTE; boolean administrativo(); String autoridade(); }` — `autoridade()` retorna `"ROLE_" + name()`.
  - `enum StatusUsuario { ATIVO, INATIVO }`.
  - `enum OperacaoAuditoria { LOGIN, LOGIN_FALHA, LOGOUT, USUARIO_CRIADO, USUARIO_ALTERADO, USUARIO_INATIVADO, USUARIO_REATIVADO, SENHA_ALTERADA, SENHA_REDEFINIDA }` (fases seguintes acrescentam valores).
  - `enum ResultadoAuditoria { SUCESSO, FALHA }`.
  - `UsuarioModel` (`tb_usuario`): `UUID usuarioId`, `String login`, `String nome`, `String email`, `String senha`, `PerfilUsuario perfil`, `StatusUsuario status`, `long versaoCredencial` (+ `incrementarVersaoCredencial()`), `LocalDateTime criadoEm`, `LocalDateTime atualizadoEm`, `@Version long versao`.
  - `UsuarioRepository`: `Optional<UsuarioModel> findByLoginIgnoreCase(String)`, `boolean existsByLoginIgnoreCase(String)`, `long countByPerfilAndStatus(PerfilUsuario, StatusUsuario)`, `@Lock(PESSIMISTIC_WRITE) List<UsuarioModel> travarAdminsAtivos()` (JPQL `perfil = ADMIN and status = ATIVO`), e `JpaSpecificationExecutor<UsuarioModel>`.
  - `AuditoriaModel` (`tb_auditoria`): `UUID auditoriaId`, `UUID usuarioId` (nulo em login falho), `String usuarioLogin`, `OffsetDateTime dataHora`, `OperacaoAuditoria operacao`, `String entidade`, `String registroId`, `String antes` (JSONB), `String depois` (JSONB), `ResultadoAuditoria resultado`, `String ip`, `String requisicaoId`. Somente inserção.

- [ ] **Step 1:** Escrever `EsquemaBancoTest extends IntegracaoBase` com: `loginUnicoSemDiferenciarCaixa()` — inserir via `JdbcTemplate` `login='Maria'` e `'maria'` → segunda inserção lança `DataIntegrityViolationException`; `perfilInvalidoRecusado()` — perfil `'GERENTE'` viola CHECK; `auditoriaNaoAceitaUpdateNemDelete()` — com o usuário da aplicação (ver Step 3) `UPDATE tb_auditoria` lança erro de permissão (este teste roda conectando com `DB_APP_USERNAME` criado no próprio teste via `CREATE ROLE ... LOGIN` e os mesmos `GRANT`s do script da Task 13; o trigger abaixo também barra o dono).
- [ ] **Step 2:** Rodar `./mvnw -q test -Dtest=EsquemaBancoTest -Danalise.skip=true`. Esperado: FAIL (tabelas inexistentes).
- [ ] **Step 3:** Escrever `V2`: `tb_usuario` (UUID `gen_random_uuid()`, `login VARCHAR(60) NOT NULL`, índice único `lower(login)`, `nome VARCHAR(120) NOT NULL`, `email VARCHAR(160)`, `senha VARCHAR(100) NOT NULL`, `perfil VARCHAR(20) NOT NULL CHECK (perfil IN ('ADMIN','PASTOR','COORDENACAO','FINANCEIRO','AGENTE'))`, `status VARCHAR(10) NOT NULL CHECK (status IN ('ATIVO','INATIVO'))`, `versao_credencial BIGINT NOT NULL DEFAULT 0`, `criado_em`, `atualizado_em TIMESTAMP NOT NULL`, `versao BIGINT NOT NULL DEFAULT 0`); `tb_sessao_encerrada` e `tb_tentativa_login` idênticas às da REF (V23 e a de sessões); `tb_auditoria` com as colunas da interface acima, `antes`/`depois` JSONB, índices `(data_hora DESC)`, `(entidade, registro_id)`, `(usuario_id, data_hora DESC)`; trigger `BEFORE UPDATE OR DELETE` que lança `RAISE EXCEPTION 'A trilha de auditoria é somente leitura'` (padrão da REF V24).
- [ ] **Step 4:** Criar enums, modelos e repositórios conforme Interfaces. `UsuarioModel.getPerfil()` mapeado com `@Enumerated(STRING)`.
- [ ] **Step 5:** Escrever `UsuarioRepositoryTest extends IntegracaoBase`: `buscaPorLoginIgnoraCaixa()` (salva `Maria.Silva`, encontra com `maria.silva`), `contaAdminsAtivos()` (2 ADMIN ativos + 1 inativo → 2).
- [ ] **Step 6:** Rodar `./mvnw -q test -Dtest='EsquemaBancoTest,UsuarioRepositoryTest' -Danalise.skip=true`. Esperado: PASS.
- [ ] **Step 7:** Commit `feat(banco): usuários, sessões encerradas, tentativas de login e auditoria imutável`.

### Task 3: Erros padronizados e observabilidade

**Files:**
- Create (portar da REF): `exceptions/*` listados na estrutura, `configs/observabilidade/RequisicaoIdFilter.java`, `configs/EntradaSemCaractereNulFilter.java`, `configs/EntradaTextoConfig.java`, `configs/TextoEntradaDeserializer.java`, `configs/DateConfig.java`, `configs/OrdenacaoSeguraInterceptor.java`, `configs/ResolverConfig.java`, `dtos/ResponsePageDto.java`, `specifications/SpecificationsTemplate.java` (vazio de specs de domínio; só a estrutura), `specifications/LikeSemAcento.java`, `utils/TextoBusca.java`, `configs/FuncoesBancoContributor.java`
- Test: `backend/src/test/java/Api/Missoes/exceptions/GlobalExceptionHandlerTest.java`, `.../configs/RequisicaoIdFilterTest.java`

**Interfaces:**
- Produces: exceções `NotFoundException(String)`, `RegraNegocioException(String)` → 422, `DuplicidadeException(String campo, String mensagem)` → 409 com `detalhesErro{campo}`, `ConflitoEstadoException(String)` → 409, `PermissaoNegadaException(String)` → 403, `TentativasExcedidasException(long segundos)` → 429 com cabeçalho `Retry-After`, `VersaoDesatualizadaException` → 409. Validação Bean → 400 com `detalhesErro` campo→mensagem. Exceção não tratada → 500 com mensagem genérica (sem stack trace) e log ERROR com `requestId`.
- Produces: cabeçalho `X-Request-Id` em toda resposta e MDC `requestId`/`usuario` nos logs.

- [ ] **Step 1:** Portar `GlobalExceptionHandler` mantendo somente os handlers das exceções acima e os genéricos (validação, JSON malformado, tipo de parâmetro, método não suportado, 404 de rota, `DataIntegrityViolationException` com tradução de constraint para mensagem, `CannotAcquireLockException` → 409, `DataAccessResourceFailureException` → 503).
- [ ] **Step 2:** Escrever `GlobalExceptionHandlerTest` (WebMvc slice com um controller de teste interno que lança cada exceção): assert de status e `codigoErro` para cada uma; `erroInesperadoNaoVazaDetalhe()` → 500, corpo sem a mensagem original.
- [ ] **Step 3:** Escrever `RequisicaoIdFilterTest`: requisição sem cabeçalho recebe `X-Request-Id` UUID; requisição com `X-Request-Id: abc-123` válido devolve o mesmo; valor com caracteres de controle é substituído.
- [ ] **Step 4:** Rodar `./mvnw -q test -Dtest='GlobalExceptionHandlerTest,RequisicaoIdFilterTest' -Danalise.skip=true`. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(api): tratamento padronizado de erros e identificação de requisições`.

### Task 4: Autenticação JWT e cadeia de segurança

**Files:**
- Create (portar da REF): `configs/security/TokenJwt.java`, `AutenticacaoJwtFilter.java`, `UsuarioDetailsImpl.java`, `UsuarioDetailsServiceImpl.java`, `AutenticacaoEntryPointImpl.java`, `AccessDeniedHandlerImpl.java`, `OrigemValidaFilter.java`, `SessoesEncerradas.java`, `WebSecurityConfigurations.java`; Create: `configs/security/Perfis.java`
- Test: `.../configs/security/TokenJwtTest.java`, `TokenJwtExpiracaoTest.java`, `AutenticacaoJwtFilterTest.java` (portar da REF e adaptar)

**Interfaces:**
- Produces: `final class Perfis { static final String[] ADMINISTRATIVOS = {"ADMIN","PASTOR","COORDENACAO","FINANCEIRO"}; static final String[] TODOS = {..., "AGENTE"}; }`.
- Produces: `UsuarioDetailsImpl` com `getUsuarioId(): UUID`, `getLogin(): String`, `getPerfil(): PerfilUsuario`, `getVersaoCredencial(): long`; authorities = `List.of(new SimpleGrantedAuthority(perfil.autoridade()))`. `isEnabled()` = status ATIVO.
- Produces: `TokenJwt.gerarJwtDoUsuario(UsuarioDetailsImpl): String`, `TokenJwt.lerIdentidade(String): Optional<IdentidadeToken>` (iguais à REF).
- Produces: o filtro recusa (401) token cuja `versaoCredencial` difere da do banco, cuja sessão (`jti`) está em `tb_sessao_encerrada`, ou de usuário INATIVO.
- Rotas nesta task em `WebSecurityConfigurations`: públicas `/autenticacao/login`, swagger (só quando habilitado), `/actuator/health/**`; `POST /autenticacao/logout`, `GET /usuarios/me`, `PUT /usuarios/me/senha` → `Perfis.TODOS`; `/usuarios/**` → `Perfis.ADMINISTRATIVOS`; `GET /auditoria/**` → `Perfis.ADMINISTRATIVOS`; demais métodos em `/auditoria/**` → `denyAll`; `/actuator/**` → `ADMINISTRATIVOS`; `anyRequest().authenticated()`. Usuários e perfis sem a tabela `tb_role` da REF (decisão: um perfil por usuário, coluna `perfil`; a REF mantém role e tipo duplicados por legado).

- [ ] **Step 1:** Portar os testes da REF `TokenJwtTest`, `TokenJwtExpiracaoTest`, `AutenticacaoJwtFilterTest`, trocando `TipoUsuario`/roles por `PerfilUsuario`. Acrescentar ao teste do filtro: `tokenDeUsuarioInativadoRecebe401()` e `tokenComVersaoAntigaRecebe401()`.
- [ ] **Step 2:** Rodar `./mvnw -q test -Dtest='TokenJwt*Test,AutenticacaoJwtFilterTest' -Danalise.skip=true`. Esperado: FAIL (classes inexistentes).
- [ ] **Step 3:** Portar as classes de `configs/security` listadas, aplicando a interface acima.
- [ ] **Step 4:** Rodar o mesmo comando. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(seguranca): JWT stateless, sessões revogáveis e cadeia de filtros`.

### Task 5: Login, logout e minha conta

**Files:**
- Create: `controllers/AutenticacaoController.java`, `dtos/LoginRecordDto.java`, `dtos/JwtRecordDto.java`, `dtos/SenhaRecordDto.java`, `dtos/UsuarioResponseDto.java`, `configs/observabilidade/AuditoriaAutenticacaoListener.java`, `services/AuditoriaService.java`, `services/impl/AuditoriaServiceImpl.java`, `validates/SenhaConstraint.java`, `validates/SenhaConstraintImpl.java`
- Test: `.../controllers/AutenticacaoControllerTest.java`, `.../services/AuditoriaServiceTest.java`

**Interfaces:**
- Produces REST:
  - `POST /autenticacao/login` body `LoginRecordDto(String login, String senha)` → 200 `JwtRecordDto(String token, String tipo="Bearer", long expiraEmSegundos, UsuarioResponseDto usuario)`; credenciais inválidas → 401 `"Login ou senha inválidos."` (mesma mensagem para usuário inexistente); inativo → 401 `"Usuário inativo. Procure a coordenação."`.
  - `POST /autenticacao/logout` → 204; encerra a sessão (`jti`).
  - `GET /usuarios/me` → `UsuarioResponseDto(UUID id, String login, String nome, String email, PerfilUsuario perfil, StatusUsuario status, LocalDateTime criadoEm)`.
  - `PUT /usuarios/me/senha` body `SenhaRecordDto(String senhaAtual, @SenhaConstraint String novaSenha)` → 204; incrementa `versaoCredencial` (todas as sessões caem, inclusive a atual) e o front leva o usuário ao login.
- Produces: `AuditoriaService.registrar(OperacaoAuditoria op, String entidade, String registroId, Object antes, Object depois, ResultadoAuditoria resultado)` — resolve usuário, IP e `requestId` do contexto; grava em transação própria (`REQUIRES_NEW`) para que falha do negócio não apague a tentativa.
- Regra de senha (`SenhaConstraint`): mínimo 8 caracteres, ao menos uma letra e um dígito; mensagem `"A senha deve ter pelo menos 8 caracteres, com letras e números."`.

- [ ] **Step 1:** Escrever `AutenticacaoControllerTest extends IntegracaoBase` (MockMvc): `loginValido()`; `senhaInvalida()` → 401 e linha `LOGIN_FALHA` na auditoria; `usuarioInativo()` → 401 com a mensagem de inativo; `loginComCaixaEEspacos()` (`"  MARIA.silva "`) → 200; `logoutInvalidaToken()` → após 204, `GET /usuarios/me` com o mesmo token → 401; `trocaDeSenhaDerrubaSessoes()` → após `PUT /usuarios/me/senha`, token antigo → 401; `senhaFracaRecusada()` → 400 com `detalhesErro.novaSenha`; `sessaoExpirada()` (relógio de teste avançado além de `jwtExpirationMs`) → 401.
- [ ] **Step 2:** Rodar `./mvnw -q test -Dtest=AutenticacaoControllerTest -Danalise.skip=true`. Esperado: FAIL.
- [ ] **Step 3:** Implementar controller, DTOs, validação e `AuditoriaService` conforme Interfaces; login normaliza com `trim()` e busca `IgnoreCase`.
- [ ] **Step 4:** Rodar o mesmo comando. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(autenticacao): login, logout, minha conta e troca de senha auditados`.

### Task 6: Limite de tentativas com Redis e saúde

**Files:**
- Create (portar da REF): `configs/security/LimiteTentativasLogin.java`, `ArmazenamentoTentativas.java`, `ArmazenamentoTentativasBanco.java`, `ArmazenamentoTentativasRedis.java`, `ArmazenamentoTentativasMemoria.java`, `configs/RedisConfig.java`, `configs/saude/*`, `configs/TentativasLoginLimpezaAgendamento.java`, `configs/SessoesEncerradasLimpezaAgendamento.java`
- Test (portar da REF e adaptar): `LimiteTentativasLoginTest.java`, `LimiteTentativasBancoIntegracaoTest.java`, `RedisIntegracaoTest.java`, `SaudeGruposIntegracaoTest.java`

**Interfaces:**
- Consumes: `AutenticacaoController` (Task 5) chama `LimiteTentativasLogin.verificar(login, ip)` antes de autenticar, `registrarFalha(login, ip)` e `limpar(login, ip)` — mesmas assinaturas da REF.
- Produces: limites `LOGIN_MAX_FALHAS_USUARIO=5`, `LOGIN_MAX_FALHAS_CONTA=20`, `LOGIN_MAX_FALHAS_IP=100`, bloqueio 15 min dobrando até 1440 min → 429 com `Retry-After`.
- Produces: saúde `/actuator/health/liveness` (sem dependências), `/readiness` (banco), `/dependencias` (banco + Redis); Redis fora → status `DEGRADADO` HTTP 200.

- [ ] **Step 1:** Portar os quatro testes da REF trocando pacote/perfis. Acrescentar a `RedisIntegracaoTest`: `loginFuncionaComRedisParado()` — parar o contêiner Redis do teste (`redis.stop()` num contêiner próprio do teste, não o compartilhado), fazer login válido → 200; 6 falhas seguidas → 429 (contadores no PostgreSQL).
- [ ] **Step 2:** Rodar `./mvnw -q test -Dtest='LimiteTentativas*,RedisIntegracaoTest,SaudeGruposIntegracaoTest' -Danalise.skip=true`. Esperado: FAIL.
- [ ] **Step 3:** Portar as classes; integrar ao `AutenticacaoController`.
- [ ] **Step 4:** Rodar o mesmo comando. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(seguranca): limite de tentativas de login com Redis e queda para PostgreSQL`.

### Task 7: Gestão de usuários e usuário inicial

**Files:**
- Create: `controllers/UsuarioController.java`, `dtos/UsuarioRecordDto.java`, `services/UsuarioService.java`, `services/impl/UsuarioServiceImpl.java`, `configs/CargaInicialConfig.java`, `validates/GruposValidacao.java`; Modify: `specifications/SpecificationsTemplate.java` (acrescentar `UsuarioSpec`)
- Test: `.../controllers/UsuarioControllerTest.java`, `.../services/UsuarioServiceImplTest.java`, `.../configs/CargaInicialConfigTest.java`, `.../services/UltimoAdminConcorrenciaTest.java`

**Interfaces:**
- Produces REST (todos `Perfis.ADMINISTRATIVOS`):
  - `GET /usuarios` — `UsuarioSpec` com `nome` (LikeSemAcento), `login` (LikeIgnoreCase), `perfil` (Equal), `status` (Equal); pageable padrão `size=10, sort=nome,ASC`; → `Page<UsuarioResponseDto>`.
  - `GET /usuarios/{id}` → `UsuarioResponseDto`.
  - `POST /usuarios` body `UsuarioRecordDto(String login, String nome, String email, PerfilUsuario perfil, @SenhaConstraint(groups=Criacao) String senha)` → 201 + `Location`; login duplicado (ignorando caixa) → 409 `detalhesErro.login`.
  - `PUT /usuarios/{id}` (cabeçalho `If-Match` com `versao`, padrão da REF) → 200; alterar perfil incrementa `versaoCredencial`.
  - `PATCH /usuarios/{id}/status` body `{ "status": "INATIVO" | "ATIVO" }` → 200; inativar incrementa `versaoCredencial`.
  - `PUT /usuarios/{id}/senha` body `{ "novaSenha": "..." }` → 204 (redefinição pelo administrativo; incrementa `versaoCredencial`).
  - Não existe `DELETE /usuarios` (usuários têm histórico de auditoria; só inativação).
- Regras em `UsuarioServiceImpl`:
  - Usuário autenticado não altera o próprio `perfil` nem `status` → 403 `"Você não pode alterar o próprio perfil ou situação."`.
  - Rebaixar ou inativar um ADMIN quando ele é o último ADMIN ativo → 409 `"O sistema precisa de pelo menos um ADMIN ativo."`; a checagem usa `travarAdminsAtivos()` na mesma transação.
  - Toda criação/alteração/inativação/reativação/redefinição grava auditoria com `antes`/`depois` sem o campo `senha`.
- Produces: `CargaInicialConfig` cria ADMIN de `ADMIN_LOGIN`/`ADMIN_NOME`/`ADMIN_SENHA` somente se não houver ADMIN ativo; senha fraca → falha a subida com mensagem clara; variáveis ausentes → não cria e registra WARN.

- [ ] **Step 1:** Escrever `UsuarioControllerTest extends IntegracaoBase`: CRUD feliz por cada perfil administrativo (parametrizado nos 4 perfis); `agenteRecebe403EmUsuarios()`; `loginDuplicadoIgnorandoCaixa409()`; `naoAlteraProprioPerfil403()`; `naoInativaProprioUsuario403()`; `alterarPerfilDerrubaSessaoDoAlterado()`; `inativarDerrubaSessao()`; `filtroPorPerfilEStatusPaginado()` (12 usuários → página de 10, `totalElements=12`); `versaoDesatualizada409()`; `respostaNuncaContemSenha()` (corpo JSON sem a chave `senha`).
- [ ] **Step 2:** Escrever `UltimoAdminConcorrenciaTest extends IntegracaoBase` (portar `UltimoGerenteConcorrenciaTest` da REF): 2 ADMIN ativos, duas threads inativam um ao outro simultaneamente → exatamente uma sucede e há 1 ADMIN ativo ao final.
- [ ] **Step 3:** Escrever `CargaInicialConfigTest` (portar da REF): cria quando não há ADMIN; não cria segundo; senha fraca lança `IllegalStateException`.
- [ ] **Step 4:** Rodar `./mvnw -q test -Dtest='UsuarioControllerTest,UltimoAdminConcorrenciaTest,CargaInicialConfigTest' -Danalise.skip=true`. Esperado: FAIL.
- [ ] **Step 5:** Implementar conforme Interfaces.
- [ ] **Step 6:** Rodar o mesmo comando. Esperado: PASS.
- [ ] **Step 7:** Commit `feat(usuarios): gestão de usuários por perfil, proteção do último ADMIN e carga inicial`.

### Task 8: Consulta da trilha de auditoria

**Files:**
- Create: `controllers/AuditoriaController.java`, `dtos/AuditoriaResponseDto.java`; Modify: `specifications/SpecificationsTemplate.java` (`AuditoriaSpec`), `services/AuditoriaService.java` (`listar`)
- Test: `.../controllers/AuditoriaControllerTest.java`

**Interfaces:**
- Produces: `GET /auditoria` com filtros `usuarioLogin` (LikeIgnoreCase), `operacao` (Equal), `entidade` (Equal), `registroId` (Equal), `desde`/`ate` (`LocalDate`, inclusivas, `ate >= desde`, intervalo máximo `aplicacao.relatorios.periodo-maximo-dias`=366 → 400); pageable `size=20, sort=dataHora,DESC` → `Page<AuditoriaResponseDto(UUID id, OffsetDateTime dataHora, String usuarioLogin, OperacaoAuditoria operacao, String entidade, String registroId, String antes, String depois, ResultadoAuditoria resultado, String ip)>`.
- Produces: `POST/PUT/PATCH/DELETE /auditoria/**` → 403 para todos.

- [ ] **Step 1:** Escrever `AuditoriaControllerTest`: lista ordenada mais recente primeiro; filtro por operação; período invertido → 400; período > 366 dias → 400; agente → 403; `DELETE /auditoria/{id}` por ADMIN → 403.
- [ ] **Step 2:** Rodar `./mvnw -q test -Dtest=AuditoriaControllerTest -Danalise.skip=true`. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Rodar o mesmo comando. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(auditoria): consulta filtrada e paginada da trilha`.

### Task 9: Matriz de permissões, OpenAPI e verificação completa do backend

**Files:**
- Create: `documents/SpringDoc.java` (portar), `backend/src/test/java/Api/Missoes/configs/security/MatrizPermissoesIntegracaoTest.java`, `docs/MATRIZ-PERMISSOES.md`, `backend/README.md`
- Modify: `config/spotbugs-exclusoes.xml` somente se um achado for falso positivo justificado no próprio arquivo.

**Interfaces:**
- Consumes: todas as rotas das Tasks 5–8.
- Produces: `MatrizPermissoesIntegracaoTest` parametrizado por (rota, método, perfil) → status esperado; tabela única no teste é a fonte de `docs/MATRIZ-PERMISSOES.md`.

- [ ] **Step 1:** Escrever o teste da matriz cobrindo, para os 5 perfis e para "sem token": `POST /autenticacao/logout`, `GET /usuarios/me`, `PUT /usuarios/me/senha`, `GET/POST /usuarios`, `GET/PUT /usuarios/{id}`, `PATCH /usuarios/{id}/status`, `PUT /usuarios/{id}/senha`, `GET /auditoria`, `DELETE /auditoria/{id}`, `GET /actuator/metrics`, `GET /actuator/health/liveness`. AGENTE: 403 em tudo que é administrativo; sem token: 401 em tudo exceto saúde e login.
- [ ] **Step 2:** Rodar `./mvnw -q test -Dtest=MatrizPermissoesIntegracaoTest -Danalise.skip=true`. Esperado: PASS (as regras já existem; se falhar, corrigir a configuração, não o teste).
- [ ] **Step 3:** Portar `SpringDoc` com título "API — Sistema de Missões IEADPE Caruaru", esquema Bearer JWT; Swagger só com `SWAGGER_ENABLED=true` (perfil dev).
- [ ] **Step 4:** Rodar `./mvnw clean verify` (com SpotBugs, PMD; Dependency-Check pode ser pulado sem `NVD_API_KEY` com `-Ddependency-check.skip=true`). Esperado: `BUILD SUCCESS`, zero testes falhando. Registrar contagem de testes no `backend/README.md`.
- [ ] **Step 5:** Escrever `docs/MATRIZ-PERMISSOES.md` (tabela da Fase 1 + matriz geral da seção 8 do spec) e `backend/README.md` (variáveis, execução, testes).
- [ ] **Step 6:** Commit `test(seguranca): matriz de permissões por perfil e documentação da API`.

### Task 10: Fundação do frontend e identidade visual

**Files:**
- Create (copiar da REF e adaptar): `frontend/package.json` (nome `missoes-frontend`, mesmas dependências e versões), `pnpm-lock.yaml` (gerado), `tsconfig*.json`, `eslint.config.js`, `.prettierrc`, `index.html` (título "Missões — IEADPE Caruaru", `lang="pt-BR"`), `vite.config.ts` (proxy `/missoes` → `http://localhost:8088`), `vitest.config.ts`, `src/testes/*`, `src/main/main.tsx`, `src/presentation/estilos/global.css`, `src/presentation/estilos/contraste.test.ts`, `src/presentation/componentes/ui/*` (botao, campos, campo-senha-oculta, cartao, aviso, dica, abas, combobox), `src/presentation/componentes/layout/marca.tsx`
- Create: `src/presentation/imagens/meridianos.svg` (motivo de meridianos e paralelos, traço fino, sem logotipo)

**Interfaces:**
- Produces tokens CSS (mesmos NOMES de papéis da REF, para os componentes portados funcionarem sem mudança): `--tinta`, `--marinho-2`, `--marinho-3`, `--acao`, `--acao-forte`, `--acao-suave`, `--chao`, `--superficie`, `--texto`, `--texto-forte`, `--suave`, `--borda`, `--borda-campo`, `--sucesso*`, `--atencao*`, `--perigo*`. Valores derivados do impresso do talão: `--tinta: #0B2A6F` (azul royal profundo), `--marinho-2: #123A8C`, `--marinho-3: #1E4FB0`, `--acao: var(--tinta)`, `--acao-forte: #0F3584`, acento da marca `--ceu: #5BA4E6` (equivalente ao laranja da REF: só marca e contadores, nunca botão). Semânticas como na REF.
- Produces: `<Marca variante="clara" | "escura" />` — texto "Departamento de Missões" + linha "IEADPE · Filial Caruaru"; sem imagem de logotipo.

- [ ] **Step 1:** Copiar configs e rodar `pnpm install`. Esperado: lockfile gerado sem erros.
- [ ] **Step 2:** Portar `contraste.test.ts` da REF ajustando os pares para os novos tokens (texto sobre chão, texto sobre superfície, branco sobre `--acao`, `--borda-campo` sobre branco ≥ 3:1, semânticas sobre seus fundos ≥ 4.5:1).
- [ ] **Step 3:** Rodar `pnpm test -- contraste`. Esperado: FAIL (global.css ainda é o da REF ou inexistente).
- [ ] **Step 4:** Escrever `global.css` com os tokens acima; ajustar um tom se algum par não atingir AA e registrar o ajuste no comentário do arquivo.
- [ ] **Step 5:** Rodar `pnpm test -- contraste`. Esperado: PASS.
- [ ] **Step 6:** Portar componentes `ui/*` e `marca.tsx`; rodar `pnpm typecheck && pnpm lint`. Esperado: sem erros.
- [ ] **Step 7:** Commit `feat(front): fundação React e paleta institucional com contraste verificado`.

### Task 11: Sessão, login e proteção de rotas no frontend

**Files:**
- Create (portar da REF): `src/domain/entidades/usuario.ts`, `src/domain/permissoes.ts` (+ teste), `src/domain/paginacao.ts`, `src/application/erros.ts`, `src/application/portas/{armazenamento-sessao,conexao,repositorio-autenticacao,repositorio-usuarios}.ts`, `src/application/casos-de-uso/autenticacao/{entrar,sair,acompanhar-sessao,alterar-senha}.ts`, `src/application/casos-de-uso/comum.ts`, `src/infrastructure/http/{cliente-http,traduzir-erro,monitor-conexao}.ts`, `src/infrastructure/armazenamento/armazenamento-sessao-navegador.ts` (+ teste), `src/infrastructure/api/{dtos,repositorio-autenticacao-api}.ts`, `src/infrastructure/api/mapeadores/{usuario,paginacao,validacao,datas}.ts`, `src/main/{configuracao,container}.ts`, `src/presentation/contexto/*`, `src/presentation/componentes/guardas.tsx`, `src/presentation/app/{aplicacao,rotas,cliente-consultas}.tsx`
- Create: `src/presentation/paginas/login/pagina-login.tsx` (+ teste)

**Interfaces:**
- Produces: `type Perfil = 'ADMIN' | 'PASTOR' | 'COORDENACAO' | 'FINANCEIRO' | 'AGENTE'`; `PERFIS_ADMINISTRATIVOS: readonly Perfil[]`; `rotulosPerfil: Record<Perfil,string>` (`ADMIN`→"Administrador", `PASTOR`→"Pastor", `COORDENACAO`→"Coordenação", `FINANCEIRO`→"Financeiro", `AGENTE`→"Agente missionário"); `pode(perfil: Perfil, acao: Acao): boolean` com `type Acao = 'gerenciarUsuarios' | 'consultarAuditoria' | 'verPainelAdministrativo' | 'verMeusDados'`.
- Produces: `<RotaProtegida acao={Acao}>` redireciona para `/entrar` sem sessão e para `/sem-acesso` sem permissão.
- Produces: resposta 401 em qualquer chamada limpa a sessão e leva a `/entrar?motivo=sessao-encerrada`, que mostra "Sua sessão terminou. Entre novamente.". 429 mostra "Muitas tentativas. Tente novamente em N minutos." usando `Retry-After`.
- Login: campos "Usuário" e "Senha", botão "Entrar", lema "Doe para semear, semeie para salvar." abaixo do formulário, fundo com `meridianos.svg` em baixa opacidade na coluna de marca (oculta abaixo de 768px).

- [ ] **Step 1:** Portar `permissoes.test.ts` e `armazenamento-sessao-navegador.test.ts` com os novos perfis: AGENTE só `verMeusDados`; os quatro administrativos tudo.
- [ ] **Step 2:** Escrever `pagina-login.test.tsx`: envia login/senha e navega para `/` (administrativo) ou `/meus-dados` (AGENTE); 401 mostra "Login ou senha inválidos."; 429 mostra mensagem com minutos; `?motivo=sessao-encerrada` mostra o aviso; botão desabilitado durante o envio; campos com `label` associados.
- [ ] **Step 3:** Rodar `pnpm test`. Esperado: FAIL.
- [ ] **Step 4:** Implementar/portar.
- [ ] **Step 5:** Rodar `pnpm verificar`. Esperado: PASS.
- [ ] **Step 6:** Commit `feat(front): login institucional, sessão e rotas protegidas por perfil`.

### Task 12: Layout, Início, usuários, auditoria e minha conta no frontend

**Files:**
- Create (portar da REF): `src/presentation/componentes/layout/{layout-app,itens-menu,trilha,trilha-contexto,foco-de-tela,aviso-conexao,alertas}.tsx|ts`, `componentes/{cabecalho-pagina,avisos,provedor-confirmacao,selos-status,rotulos-status,layout-formulario}.tsx`, `componentes/tabela/*`, `componentes/filtros/painel-filtros.tsx`, `src/application/casos-de-uso/usuarios/{listar-usuarios,buscar-usuario,salvar-usuario}.ts`, `src/infrastructure/api/repositorio-usuarios-api.ts`
- Create: `src/application/casos-de-uso/usuarios/{alterar-status-usuario,redefinir-senha-usuario}.ts`, `src/application/portas/repositorio-auditoria.ts`, `src/application/casos-de-uso/auditoria/listar-auditoria.ts`, `src/infrastructure/api/repositorio-auditoria-api.ts`, `src/presentation/paginas/{inicio/pagina-inicio,usuarios/pagina-usuarios,usuarios/pagina-usuario-form,auditoria/pagina-auditoria,conta/pagina-minha-conta,meus-dados/pagina-meus-dados,pagina-sem-acesso,pagina-nao-encontrada}.tsx` (+ testes das quatro primeiras)

**Interfaces:**
- Consumes: `pode()` e `RotaProtegida` (Task 11); REST das Tasks 5, 7, 8.
- Produces menu (filtrado por `pode`): Início, Usuários, Auditoria (administrativos); Meus dados (AGENTE); Minha conta (todos). Itens das Fases 2–4 (Agentes, Talões, Prestações, Relatórios, Importação) NÃO aparecem até existirem.
- Início (administrativo): saudação com nome e perfil, cartões de atalho para Usuários e Auditoria, e um aviso neutro "Os indicadores de arrecadação aparecerão aqui quando as prestações de contas começarem a ser registradas." — nenhum número inventado.
- Meus dados (AGENTE): nome, login, perfil e aviso "Seus talões e prestações de contas aparecerão aqui." (dados reais de `/usuarios/me`).
- Usuários: tabela com filtros nome/login/perfil/status, paginação no servidor; formulário de criação/edição com validação zod espelhando o backend; ações Inativar/Reativar/Redefinir senha com confirmação; perfil e status do próprio usuário desabilitados com dica "Você não pode alterar o próprio perfil."
- Auditoria: tabela com filtros período/operação/usuário; detalhe expansível mostrando `antes`/`depois` formatados.
- Responsivo: menu lateral vira gaveta abaixo de 1024px; tabelas viram lista de cartões abaixo de 640px (padrão `modo-lista` da REF).

- [ ] **Step 1:** Escrever testes: `pagina-usuarios.test.tsx` (lista paginada, filtro envia parâmetros, 409 mostra erro no campo login, próprio perfil desabilitado); `pagina-auditoria.test.tsx` (filtro de período inválido mostra erro sem chamar API); `pagina-inicio.test.tsx` (não exibe valores monetários; mostra aviso de indicadores); `layout-app.test.tsx` (AGENTE não vê Usuários/Auditoria; administrativo vê).
- [ ] **Step 2:** Rodar `pnpm test`. Esperado: FAIL.
- [ ] **Step 3:** Implementar/portar.
- [ ] **Step 4:** Rodar `pnpm verificar`. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(front): layout institucional, início, usuários, auditoria e minha conta`.

### Task 13: Docker Compose, operação e verificação ponta a ponta

**Files:**
- Create (portar da REF): `backend/Dockerfile`, `backend/.dockerignore`, `frontend/Dockerfile` (`VITE_API_URL=/missoes`), `frontend/docker/nginx.conf` (proxy `/missoes/` → `backend:8088`, `/saude`), `frontend/docker/cabecalhos-seguranca.conf`, `docker-compose.yml` (db, redis, backend, frontend; redes `borda` e `dados` internal; volume `missoes_dados-postgres`; healthchecks; `restart: unless-stopped`; só o frontend publica `APP_PORT`), `docker-compose.dev.yml` (db e redis em `127.0.0.1`), `docker-compose.https.yml` + `infra/caddy/Caddyfile`, `scripts/docker/{backup-banco.sh,restaurar-banco.sh,atualizar.sh,criar-usuario-aplicacao.sh,initdb/*}`, `.env.example`, `docs/OPERACAO_DOCKER.md`, `docs/CONTRATO_API.md`, `README.md`

**Interfaces:**
- Produces `.env.example` com: `APP_PORT=8080`, `DB_NAME=missoes`, `DB_USERNAME`, `DB_PASSWORD`, `DB_APP_USERNAME`, `DB_APP_PASSWORD`, `REDIS_PASSWORD`, `JWT_SECRET`, `ADMIN_LOGIN`, `ADMIN_NOME`, `ADMIN_SENHA`, `TRUSTED_PROXIES`, `APP_DOMINIO` (Caddy) — todos sem valor.
- API conecta com `DB_APP_USERNAME` (só DML; sem UPDATE/DELETE em `tb_auditoria`); Flyway migra com `DB_USERNAME`.

- [ ] **Step 1:** Portar arquivos; `cp .env.example .env` com valores locais gerados (`openssl rand -base64 64` para `JWT_SECRET`).
- [ ] **Step 2:** Rodar `docker compose up -d --build` e `docker compose ps`. Esperado: db, redis, backend, frontend `healthy`.
- [ ] **Step 3:** Verificar ponta a ponta com curl via nginx: `POST http://localhost:8080/missoes/autenticacao/login` com o ADMIN inicial → 200 com token; `GET /missoes/usuarios/me` → 200; `GET /missoes/v3/api-docs` → 404/403 (Swagger desligado em prod); porta 5432 e 6379 não acessíveis do host.
- [ ] **Step 4:** Verificar no navegador (skill de navegador ou manual): login, menu por perfil, criar um usuário COORDENACAO e um AGENTE, entrar como AGENTE e confirmar que só vê Meus dados e Minha conta; testar em 375px, 768px e 1440px.
- [ ] **Step 5:** Rodar `scripts/docker/backup-banco.sh`, depois `restaurar-banco.sh <dump>` num banco de teste; conferir contagem de `tb_usuario` igual.
- [ ] **Step 6:** Escrever `README.md` (visão, arquitetura, tecnologias, execução com e sem Docker, testes, estado da fase), `docs/OPERACAO_DOCKER.md`, `docs/CONTRATO_API.md` (rotas da Fase 1).
- [ ] **Step 7:** Rodar a verificação final: `cd backend && ./mvnw clean verify -Ddependency-check.skip=true` e `cd frontend && pnpm verificar && pnpm build`. Esperado: tudo verde; registrar números no README.
- [ ] **Step 8:** Commit `feat(infra): Docker Compose de produção, backup/restauração e documentação da Fase 1`.
