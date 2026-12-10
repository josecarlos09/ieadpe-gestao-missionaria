# Fase 2 — Gestão Operacional e Revisão Visual — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Áreas, congregações, agentes, talões, associação/transferência/devolução de talões, área do agente
(`/me`), extrato do talão em PDF e a revisão visual missionária do frontend, sobre a base da Fase 1.

**Architecture:** Mesmo padrão da Fase 1: backend `Api.Missoes` (controllers finos → services/impl → repositorys JPA,
`*RecordDto`/`*ResponseDto`, `SpecificationsTemplate`, `AuditoriaService.registrar`, If-Match/ETag via `VersaoHttp`),
Flyway `V3`; frontend em camadas domain/application/infrastructure/presentation com TanStack Query/Table.

**Tech Stack:** Java 21, Spring Boot 4.2.0, PostgreSQL 17, Flyway, OpenPDF 3.0.6 (novo, já usado na referência),
PDFBox (teste), React 19, TypeScript, Tailwind 4, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-09-sistema-missoes-design.md` (seções 2, 5, 6, 7, 8, 10, 13-A).

## Global Constraints

- Valores: `NUMERIC(12,2)` / `BigDecimal`; chaves UUID; datas `TIMESTAMP`/`DATE` como em V2.
- Valor de face do talão: somente 2, 10, 20, 50, 100 (CHECK no banco e validação no DTO).
- Número do talão é informado pelo usuário, nunca gerado. Único por `(numero, valor_face)` (ruling P7).
- Congregação e área escolhidas de forma independente no cadastro do agente.
- Um talão tem no máximo uma associação aberta (`fim IS NULL`), garantido por índice único parcial.
- Agente nunca lança nada; endpoints do agente ficam em `/me/...` e nunca recebem ID de agente.
- Rotas administrativas: `hasAnyRole(Perfis.ADMINISTRATIVOS)`; `/me/**`: `hasRole(AGENTE)`.
- Registro com histórico (associação) não é excluído fisicamente: só inativado (409 com mensagem orientando inativar).
- Toda alteração gera auditoria (novas constantes em `OperacaoAuditoria`).
- Edição com If-Match obrigatório (padrão `VersaoHttp`).
- Menu mostra apenas áreas que já funcionam (regra de `itens-menu.ts`).
- Logotipo: nenhum inventado; marca em texto até os arquivos oficiais chegarem.
- Contraste WCAG AA verificado por `contraste.test.ts` para toda cor nova.

## Rulings (registradas ao escrever o plano)

- P5: "PDF do talão" = **extrato do talão** (identificação da igreja e departamento, número, valor de face, agente
  atual, congregação/área, histórico de associações, espaço para conferência). As prestações entram no extrato na Fase 3.
- P7: unicidade `(numero, valor_face)`.
- P8: CPF opcional, validado (dígitos verificadores) e único quando presente.
- Agente com talão aberto não pode ser inativado: devolver ou transferir antes (409).

## Review Focus

1. Dois usuários associando o mesmo talão ao mesmo tempo → um vence, o outro recebe 409 "talão já está com um agente" (Task 4: `associacoesConcorrentesSoUmaVence`).
2. Agente troca o ID de talão na URL de `/me/taloes/{id}` para um talão de outro agente → 404, sem revelar existência (Task 5: `agenteNaoVeTalaoDeOutro`).
3. Inativar agente com talão em mãos → 409 com orientação (Task 3: `inativarAgenteComTalaoAbertoRecusa`).
4. Busca "joao" encontra "João" em agentes, áreas e congregações (Task 2 e 3: `buscaSemAcento`).
5. Mesmo número com valores diferentes é aceito; mesmo número e valor recusado com 409 claro (Task 4: `numeroRepetidoMesmoValorRecusa`).

---

### Task 1: Migração V3 — áreas, congregações, agentes, talões, associações

**Files:**
- Create: `backend/src/main/resources/db/migration/V3__areas_congregacoes_agentes_taloes.sql`
- Modify: `backend/src/test/java/Api/Missoes/repositorys/EsquemaBancoTest.java`

**Interfaces:**
- Produces tabelas: `tb_area(area_id, nome, ativo, criado_em, atualizado_em, versao)`,
  `tb_congregacao(congregacao_id, nome, ativo, criado_em, atualizado_em, versao)`,
  `tb_agente(agente_id, nome, cpf, telefone, email, congregacao_id FK, area_id FK, situacao CHECK ATIVO|INATIVO, data_cadastro DATE, observacoes, usuario_id FK UNIQUE NULL, criado_em, atualizado_em, versao)`,
  `tb_talao(talao_id, numero VARCHAR(20), valor_face NUMERIC(12,2) CHECK IN (2,10,20,50,100), situacao CHECK DISPONIVEL|COM_AGENTE|FINALIZADO|INATIVO, agente_atual_id FK NULL, observacoes, criado_em, atualizado_em, versao)`,
  `tb_associacao_talao(associacao_id, talao_id FK, agente_id FK, inicio TIMESTAMP, fim TIMESTAMP NULL, motivo_fim CHECK DEVOLUCAO|TRANSFERENCIA|FINALIZACAO NULL, responsavel_id FK usuario)`.
- Índices: `uk_area_nome (lower(nome))`, `uk_congregacao_nome (lower(nome))`, `uk_agente_cpf` parcial `WHERE cpf IS NOT NULL`,
  `uk_talao_numero_valor (numero, valor_face)`, `uk_associacao_aberta (talao_id) WHERE fim IS NULL`,
  `idx_agente_nome_sem_acento (f_sem_acento(nome))` (+ trgm condicional como V2), `idx_agente_area`, `idx_agente_congregacao`, `idx_associacao_agente`.
- CHECK de coerência: `(situacao = 'COM_AGENTE') = (agente_atual_id IS NOT NULL)`.
- GRANT SELECT/INSERT/UPDATE/DELETE ao usuário da aplicação como em V2.

- [ ] **Step 1:** Em `EsquemaBancoTest` adicionar `talaoNaoAceitaValorDeFaceForaDaLista` (INSERT com 5.00 → `DataIntegrityViolationException`), `talaoComAgenteExigeAgenteAtual`, `soUmaAssociacaoAbertaPorTalao` (segunda associação aberta → violação), `cpfRepetidoRecusado`, `mesmoNumeroComValorDiferenteAceito`.
- [ ] **Step 2:** `cd backend && ./mvnw -q test -Dtest=EsquemaBancoTest` — Expected: FAIL (tabelas inexistentes).
- [ ] **Step 3:** Escrever V3.
- [ ] **Step 4:** Mesmo comando — Expected: PASS.
- [ ] **Step 5:** Commit `feat(banco): V3 áreas, congregações, agentes, talões e associações`.

### Task 2: Áreas e congregações (backend)

**Files:**
- Create: `models/AreaModel.java`, `models/CongregacaoModel.java`, `repositorys/AreaRepository.java`, `repositorys/CongregacaoRepository.java`, `dtos/CadastroApoioRecordDto.java` (`nome` @NotBlank @Size(max=120)), `dtos/CadastroApoioResponseDto.java` (`id, nome, ativo, versao`), `dtos/AtivoRecordDto.java` (`Boolean ativo` @NotNull), `services/CadastroApoioService.java` + `services/impl/CadastroApoioServiceImpl.java`, `controllers/AreaController.java`, `controllers/CongregacaoController.java`
- Modify: `enums/OperacaoAuditoria.java` (+ `AREA_CRIADA, AREA_ALTERADA, CONGREGACAO_CRIADA, CONGREGACAO_ALTERADA`), `specifications/SpecificationsTemplate.java` (`AreaSpec`, `CongregacaoSpec`: nome LikeSemAcento, ativo Equal), `configs/security/WebSecurityConfigurations.java`
- Test: `controllers/AreaControllerTest.java`, `controllers/CongregacaoControllerTest.java`, `MatrizPermissoesIntegracaoTest.java`

**Interfaces:**
- Rotas: `GET/POST /areas`, `GET/PUT /areas/{id}` (If-Match), `PATCH /areas/{id}/ativo`; idem `/congregacoes`. Leitura (`GET`) liberada a ADMINISTRATIVOS; sem DELETE (só inativar).
- `GET /areas?ativo=true&nome=` paginado, padrão `sort=nome`.

- [ ] **Step 1:** Testes: `criaListaEFiltraPorNomeSemAcento` ("Agreste" vs busca "agrest"), `nomeDuplicadoIgnorandoMaiusculas409`, `atualizarSemIfMatch428`, `inativarEReativar`, `agenteRecebe403`; mesmas para congregações; linhas novas na matriz.
- [ ] **Step 2:** `./mvnw -q test -Dtest='AreaControllerTest,CongregacaoControllerTest,MatrizPermissoesIntegracaoTest'` — Expected: FAIL.
- [ ] **Step 3:** Implementar (um service genérico por tipo via dois repositórios; nome normalizado com `trim` e espaços colapsados).
- [ ] **Step 4:** Mesmo comando — Expected: PASS.
- [ ] **Step 5:** Commit `feat(cadastros): áreas e congregações`.

### Task 3: Agentes (backend)

**Files:**
- Create: `models/AgenteModel.java`, `enums/SituacaoAgente.java`, `repositorys/AgenteRepository.java`, `dtos/AgenteRecordDto.java`, `dtos/AgenteResponseDto.java`, `dtos/AcessoAgenteRecordDto.java` (`login`, `senha` @SenhaConstraint), `dtos/SituacaoAgenteRecordDto.java`, `services/AgenteService.java` + impl, `controllers/AgenteController.java`, `validates/CpfConstraint.java` + `CpfConstraintImpl.java`
- Modify: `OperacaoAuditoria` (+ `AGENTE_CRIADO, AGENTE_ALTERADO, AGENTE_INATIVADO, AGENTE_REATIVADO, AGENTE_EXCLUIDO, AGENTE_ACESSO_CRIADO`), `SpecificationsTemplate` (`AgenteSpec`: nome LikeSemAcento, areaId, congregacaoId, situacao Equal; parâmetro `comTalao` boolean via spec própria), `WebSecurityConfigurations`
- Test: `controllers/AgenteControllerTest.java`, matriz

**Interfaces:**
- `AgenteRecordDto(nome, cpf?, telefone?, email?, UUID congregacaoId, UUID areaId, LocalDate dataCadastro?, observacoes?, AcessoAgenteRecordDto acesso?)` — `acesso` opcional cria o `tb_usuario` com perfil AGENTE na mesma transação.
- `AgenteResponseDto(id, nome, cpf, telefone, email, congregacao{id,nome}, area{id,nome}, situacao, dataCadastro, observacoes, usuarioLogin, quantidadeTaloesComAgente, versao)`.
- Rotas: `GET/POST /agentes`, `GET/PUT /agentes/{id}`, `PATCH /agentes/{id}/situacao`, `POST /agentes/{id}/acesso`, `DELETE /agentes/{id}`.
- `AgenteService.buscarPorUsuario(UUID usuarioId): Optional<AgenteModel>` (usado na Task 5).
- Inativar agente inativa também o usuário dele (sessões derrubadas via `versao_credencial`).

- [ ] **Step 1:** Testes: `criaAgenteSemTalaoESemAcesso`, `criaAgenteComAcessoGeraUsuarioAgente`, `loginDeAcessoRepetido409`, `cpfInvalido400`, `cpfDuplicado409`, `congregacaoInativaRecusada422`, `buscaSemAcento`, `filtrosCombinadosAreaCongregacaoSituacao`, `inativarAgenteComTalaoAbertoRecusa` (depende da Task 4 — escrever com inserção direta via repositório), `inativarDerrubaSessaoDoAgente`, `excluirSemHistorico204`, `excluirComHistorico409`, `agenteRecebe403`.
- [ ] **Step 2:** `./mvnw -q test -Dtest='AgenteControllerTest,MatrizPermissoesIntegracaoTest'` — Expected: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Mesmo comando — Expected: PASS.
- [ ] **Step 5:** Commit `feat(agentes): cadastro, filtros, acesso e inativação`.

### Task 4: Talões e associações (backend)

**Files:**
- Create: `models/TalaoModel.java`, `models/AssociacaoTalaoModel.java`, `enums/SituacaoTalao.java`, `enums/MotivoFimAssociacao.java`, `repositorys/TalaoRepository.java`, `repositorys/AssociacaoTalaoRepository.java`, `dtos/TalaoRecordDto.java` (`numero` @Pattern `[0-9A-Za-z-]{1,20}`, `valorFace` validado na lista), `dtos/TalaoResponseDto.java`, `dtos/AssociarTalaoRecordDto.java` (`agenteId`), `dtos/EncerrarAssociacaoRecordDto.java` (`motivo` DEVOLUCAO|FINALIZACAO), `dtos/AssociacaoResponseDto.java`, `services/TalaoService.java` + impl, `controllers/TalaoController.java`
- Modify: `OperacaoAuditoria` (+ `TALAO_CRIADO, TALAO_ALTERADO, TALAO_INATIVADO, TALAO_REATIVADO, TALAO_EXCLUIDO, TALAO_ASSOCIADO, TALAO_TRANSFERIDO, TALAO_DEVOLVIDO, TALAO_FINALIZADO`), `SpecificationsTemplate` (`TalaoSpec`: numero LikeIgnoreCase, valorFace, situacao, agenteAtualId), `WebSecurityConfigurations`
- Test: `controllers/TalaoControllerTest.java`, `services/AssociacaoConcorrenciaTest.java`, matriz

**Interfaces:**
- Rotas: `GET/POST /taloes`, `GET/PUT /taloes/{id}`, `DELETE /taloes/{id}`, `PATCH /taloes/{id}/ativo`, `POST /taloes/{id}/associacao` (associar ou transferir: se já houver associação aberta para outro agente, encerra com TRANSFERENCIA e abre nova, na mesma transação), `POST /taloes/{id}/associacao/encerrar`, `GET /taloes/{id}/associacoes`.
- Transições: DISPONIVEL→COM_AGENTE (associar); COM_AGENTE→COM_AGENTE (transferir); COM_AGENTE→DISPONIVEL (devolver); COM_AGENTE→FINALIZADO (finalizar); DISPONIVEL↔INATIVO; FINALIZADO é final. Qualquer outra → 409.
- Associar a agente INATIVO → 422. Associar ao mesmo agente que já tem → 409.
- `TalaoService.listarDoAgente(UUID agenteId, Pageable)`, `TalaoService.historico(UUID talaoId): List<AssociacaoTalaoModel>` (usados na Task 5 e 6).

- [ ] **Step 1:** Testes: `criaTalaoDisponivel`, `numeroRepetidoMesmoValorRecusa`, `mesmoNumeroValorDiferenteAceito`, `valorFaceInvalido400`, `associarDevolverFinalizar`, `transferirEncerraAnteriorComMotivo`, `associarAgenteInativo422`, `transicaoInvalida409` (associar FINALIZADO), `excluirComHistorico409`, `filtrarPorSituacaoEAgente`, `associacoesConcorrentesSoUmaVence` (duas threads, `CountDownLatch`; uma 200 e outra 409; uma única associação aberta no banco).
- [ ] **Step 2:** `./mvnw -q test -Dtest='TalaoControllerTest,AssociacaoConcorrenciaTest,MatrizPermissoesIntegracaoTest'` — Expected: FAIL.
- [ ] **Step 3:** Implementar (travar o talão com `@Lock(PESSIMISTIC_WRITE)` ao associar; violação do índice parcial traduzida para `ConflitoEstadoException`).
- [ ] **Step 4:** Mesmo comando — Expected: PASS.
- [ ] **Step 5:** Commit `feat(taloes): cadastro, associação, transferência, devolução e histórico`.

### Task 5: Área do agente (`/me`)

**Files:**
- Create: `controllers/MeController.java`, `dtos/MeuTalaoResponseDto.java`
- Modify: `WebSecurityConfigurations` (`/me/**` → `hasRole(AGENTE)`)
- Test: `controllers/MeControllerTest.java`, matriz

**Interfaces:**
- `GET /me/agente` → `AgenteResponseDto` do usuário do token (404 se o usuário AGENTE ainda não tiver cadastro de agente).
- `GET /me/taloes?situacao=` → talões atualmente com o agente e os que ele já teve (via associações), paginado.
- `GET /me/taloes/{id}` e `GET /me/taloes/{id}/associacoes` → somente se o agente tem ou teve associação com o talão; senão 404.

- [ ] **Step 1:** Testes: `agenteVeSeusDados`, `agenteVeSoSeusTaloes`, `agenteNaoVeTalaoDeOutro` (404), `talaoTransferidoContinuaNoHistoricoDoAnterior`, `administrativoRecebe403EmMe`.
- [ ] **Step 2:** `./mvnw -q test -Dtest='MeControllerTest,MatrizPermissoesIntegracaoTest'` — Expected: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Mesmo comando — Expected: PASS.
- [ ] **Step 5:** Commit `feat(me): área do agente com isolamento`.

### Task 6: Extrato do talão em PDF

**Files:**
- Modify: `backend/pom.xml` (+ `com.github.librepdf:openpdf:3.0.6`; teste `org.apache.pdfbox:pdfbox:3.0.5`)
- Create: `documents/CabecalhoInstitucional.java` (cabeçalho: "Assembleia de Deus em Pernambuco — Filial Caruaru", "Departamento de Missões", título, data de geração, emitido por; rodapé com lema e página), `documents/ExtratoTalaoDocument.java`
- Modify: `TalaoController` (`GET /taloes/{id}/extrato.pdf`), `MeController` (`GET /me/taloes/{id}/extrato.pdf`)
- Test: `documents/ExtratoTalaoDocumentTest.java`

- [ ] **Step 1:** Testes (PDFBox extrai texto): `extratoTrazIgrejaNumeroValorEAgente`, `extratoListaAssociacoes`, `extratoTemEspacoDeConferencia` ("Conferido por"), `agenteNaoBaixaExtratoDeOutro` (404), `contentTypePdfENomeDeArquivo` (`talao-<numero>-<valor>.pdf`).
- [ ] **Step 2:** `./mvnw -q test -Dtest=ExtratoTalaoDocumentTest` — Expected: FAIL.
- [ ] **Step 3:** Implementar (A4 retrato, paleta institucional `#0B2A6F`, fonte Helvetica embutida do OpenPDF).
- [ ] **Step 4:** Mesmo comando — Expected: PASS; depois suíte inteira `./mvnw -q test` — Expected: BUILD SUCCESS.
- [ ] **Step 5:** Commit `feat(pdf): extrato do talão com cabeçalho institucional`.

### Task 7: Revisão visual missionária (frontend)

**Files:**
- Modify: `frontend/src/presentation/estilos/global.css` (raios: `--raio-sm 4px`, `--raio 6px`, `--raio-lg 10px`; sombras reduzidas a uma camada; utilitária `.motivo-meridianos` em SVG inline de linhas finas `--prata` a 12% de opacidade), `funcionalidades/autenticacao/pagina-login.tsx` (painel institucional à esquerda em `--tinta` com meridianos, nome da igreja, "Departamento de Missões", lema; formulário à direita; no celular painel vira faixa no topo), `componentes/layout/marca.tsx`, `paginas/pagina-inicio.tsx` (remover o círculo decorativo; faixa de saudação discreta)
- Test: `pagina-login.test.tsx`, `contraste.test.ts`

- [ ] **Step 1:** Testes: `loginMostraIgrejaDepartamentoELema`, `loginTemBotaoMostrarSenhaQueAlternaTipo` (aria-pressed), `loginErroAnunciadoEmAlerta` (role=alert), contraste das novas combinações (prata sobre tinta não usada para texto).
- [ ] **Step 2:** `cd frontend && pnpm vitest run src/presentation/funcionalidades/autenticacao src/presentation/estilos --maxWorkers=2` — Expected: FAIL nos testes novos.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Mesmo comando — Expected: PASS; `pnpm lint && pnpm typecheck` — Expected: sem erros.
- [ ] **Step 5:** Commit `feat(front): identidade visual missionária no login, marca e início`.

### Task 8: Configurações — áreas e congregações (frontend)

**Files:**
- Create: `domain/entidades/cadastro-apoio.ts` (`interface CadastroApoio { id: string; nome: string; ativo: boolean; versao: number }`), `application/portas/repositorio-cadastros-apoio.ts` (`listar(tipo: 'areas'|'congregacoes', filtros, pagina)`, `salvar`, `alterarAtivo`), casos de uso em `application/casos-de-uso/cadastros-apoio/`, `infrastructure/api/repositorio-cadastros-apoio-api.ts` + mapeador, `presentation/funcionalidades/configuracoes/pagina-configuracoes.tsx` (abas Áreas | Congregações | Usuários→link), `.../lista-cadastro-apoio.tsx` (tabela com edição em linha e inativar)
- Modify: `domain/permissoes.ts` (+ `cadastros:gerenciar`), `itens-menu.ts` (+ "Configurações", grupo Administração, ícone `Settings`), `rotas.tsx`, `main/container.ts`
- Test: testes ao lado de cada arquivo novo

- [ ] **Step 1:** Testes: `listaAreasComBuscaSemAcento`, `criaAreaEMostraNaLista`, `nomeDuplicadoMostraErroNoCampo`, `inativarPedeConfirmacao`, `agenteNaoVeConfiguracoes`.
- [ ] **Step 2:** `pnpm vitest run src/presentation/funcionalidades/configuracoes src/infrastructure/api --maxWorkers=2` — Expected: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Mesmo comando — Expected: PASS.
- [ ] **Step 5:** Commit `feat(front): configurações de áreas e congregações`.

### Task 9: Agentes (frontend)

**Files:**
- Create: `domain/entidades/agente.ts`, porta, casos de uso (`listar-agentes`, `salvar-agente`, `alterar-situacao-agente`, `criar-acesso-agente`, `excluir-agente`), repositório API + mapeador, `presentation/funcionalidades/agentes/pagina-agentes.tsx` (tabela: nome, congregação, área, talões com ele, situação; filtros na URL: busca, área, congregação, situação, com/sem talão), `pagina-formulario-agente.tsx` (etapas: Dados → Vínculo (congregação, área) → Acesso opcional com senha gerada), `pagina-detalhe-agente.tsx` (dados, talões com ele, botão "Entregar talão")
- Modify: `permissoes.ts` (+ `agentes:gerenciar`), `itens-menu.ts` (+ "Agentes missionários", grupo Departamento, ícone `Users`), `BARRA_INFERIOR`, `rotas.tsx`, `container.ts`
- Test: ao lado

- [ ] **Step 1:** Testes: `filtrosVaoParaUrl`, `cadastroSemAcesso`, `cadastroComAcessoMostraSenhaUmaVez`, `cpfInvalidoMostraErro`, `inativarComTalaoMostraMensagemDoServidor`, `detalheListaTaloesDoAgente`.
- [ ] **Step 2:** `pnpm vitest run src/presentation/funcionalidades/agentes --maxWorkers=2` — Expected: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Mesmo comando — Expected: PASS.
- [ ] **Step 5:** Commit `feat(front): agentes missionários`.

### Task 10: Talões (frontend)

**Files:**
- Create: `domain/entidades/talao.ts` (`VALORES_FACE = [2,10,20,50,100] as const`, `SituacaoTalao`), porta, casos de uso (`listar-taloes`, `salvar-talao`, `associar-talao`, `encerrar-associacao`, `baixar-extrato`), repositório API + mapeador, `presentation/funcionalidades/taloes/pagina-taloes.tsx` (filtros: número, valor, situação, agente), `pagina-formulario-talao.tsx` (cadastro em lote opcional: vários números do mesmo valor separados por vírgula), `pagina-detalhe-talao.tsx` (situação, agente atual, linha do tempo de associações, ações Entregar/Transferir/Devolver/Finalizar com confirmação, Baixar extrato), `folha-associar-talao.tsx` (combobox de agentes ativos)
- Modify: `permissoes.ts` (+ `taloes:gerenciar`), `itens-menu.ts` (+ "Talões", ícone `BookOpen`), `selos-status.tsx` (situações do talão com palavra), `rotas.tsx`, `container.ts`
- Test: ao lado

- [ ] **Step 1:** Testes: `valorFaceSoAceitaLista`, `cadastroEmLoteInformaQuaisFalharam`, `transferirPedeConfirmacaoComNomes`, `conflito409MostraMensagemERecarrega`, `linhaDoTempoMostraTransferencia`, `baixarExtratoChamaArquivo`.
- [ ] **Step 2:** `pnpm vitest run src/presentation/funcionalidades/taloes --maxWorkers=2` — Expected: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Mesmo comando — Expected: PASS.
- [ ] **Step 5:** Commit `feat(front): talões, associação e extrato`.

### Task 11: Área do agente (frontend)

**Files:**
- Create: casos de uso `me/*`, repositório API `/me`, `presentation/funcionalidades/meu-painel/pagina-meu-painel.tsx` (talões com ele, por valor), `.../meu-talao/pagina-meus-taloes.tsx` + detalhe com extrato
- Modify: `meus-dados/pagina-meus-dados.tsx` → "Meu cadastro" (somente leitura + trocar senha), `itens-menu.ts` (AGENTE: Meu painel, Meu cadastro, Meu talão; "Minhas contribuições" e "Meu histórico" entram na Fase 3), `BARRA_INFERIOR.AGENTE`, `login` `destinoDe` (agente cai em `/meu-painel`)
- Test: ao lado

- [ ] **Step 1:** Testes: `agenteVeSoMenusDoAgente`, `meuPainelListaTaloesComigo`, `semCadastroDeAgenteMostraOrientacao`, `talaoDeOutro404MostraNaoEncontrado`.
- [ ] **Step 2:** `pnpm vitest run src/presentation/funcionalidades/meu-painel src/presentation/funcionalidades/meu-talao src/presentation/funcionalidades/meus-dados --maxWorkers=2` — Expected: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Mesmo comando — Expected: PASS; suíte `pnpm test -- --maxWorkers=2 && pnpm lint && pnpm typecheck` — Expected: tudo verde.
- [ ] **Step 5:** Commit `feat(front): área do agente`.

### Task 12: Documentação, Docker e verificação ponta a ponta

**Files:**
- Modify: `docs/MATRIZ-PERMISSOES.md`, `docs/CONTRATO_API.md`, `README.md` (o que a Fase 2 entrega)

- [ ] **Step 1:** `cd backend && ./mvnw -q verify` — Expected: BUILD SUCCESS (testes + SpotBugs + PMD).
- [ ] **Step 2:** `docker compose up -d --build` e aguardar `healthy` em todos — Expected: 4 serviços healthy.
- [ ] **Step 3:** Fumaça com `curl`: login admin, criar área, congregação, agente com acesso, talão, associar; login do agente; `/me/taloes` traz 1; talão de outro → 404; extrato PDF 200 `application/pdf`.
- [ ] **Step 4:** Conferência no navegador (login novo, agentes, talões, área do agente), inclusive largura de celular.
- [ ] **Step 5:** Commit `docs: fase 2 — matriz, contrato da API e README`.
