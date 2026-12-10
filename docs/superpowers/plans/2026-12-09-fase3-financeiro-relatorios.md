# Fase 3 — Financeiro e relatórios: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Registrar as prestações de contas (com estorno), mostrar o painel com indicadores e gráficos, gerar os cinco
relatórios em tela, PDF e Excel, e dar ao agente "Minhas contribuições" e "Meu histórico".

**Architecture:** Backend Spring Boot 4.2 nos pacotes existentes (models, repositorys, services/impl, controllers,
dtos, documents). Agregações do painel e dos relatórios em SQL nativo com parâmetros; um único serviço monta os dados
de cada relatório e os três formatos leem o mesmo objeto (garante consistência). Frontend nas camadas
domain/application/infrastructure/presentation, casos de uso via `CasosDeUso`, gráficos em SVG próprio.

**Tech Stack:** Java 21, Spring Boot 4.2, PostgreSQL 17, Flyway, OpenPDF 3.0.6, Apache POI (poi-ooxml 5.4.1),
React 19, TanStack Query, Tailwind 4, Vitest, Testcontainers.

**Spec:** `docs/superpowers/specs/2026-12-09-sistema-missoes-design.md` (seções 2, 6, 7, 9, 13-A).

## Global Constraints

- Valores monetários `NUMERIC(12,2)` / `BigDecimal`; `valor_total = quantidade_folhas * valor_unitario` (CHECK).
- Prestação de contas é imutável; correção só por estorno com motivo, auditado.
- Congregação e área são copiadas para a prestação na data do lançamento.
- Indicadores excluem prestações estornadas (seção 2 da spec).
- Somente ADMIN, PASTOR, COORDENACAO e FINANCEIRO lançam; AGENTE só lê os próprios dados por `/me`.
- Relatórios: período máximo de 366 dias; geração registrada na auditoria (`RELATORIO_GERADO`).
- Erros: 409 conflito de estado, 422 regra de negócio, 404 não encontrado, campo em `detalhesErro`.

## Review Focus

1. Prestação para talão que não está com o agente informado (ou foi transferido no meio) → 409, nada gravado.
2. Estornar duas vezes a mesma prestação, inclusive em paralelo → a segunda recebe 409.
3. Estorno de prestação que finalizou o talão → talão volta a ficar com o agente (associação reaberta).
4. Totais do relatório iguais em JSON, PDF e Excel para o mesmo filtro (teste de consistência).
5. Agente pedindo `/me/prestacoes` só recebe as próprias; prestação de outro agente → 404.

---

### Task 1: Prestação de contas (backend)

**Files:** `V4__prestacoes_contas.sql`, `PrestacaoContasModel`, `OrigemPrestacao`, `PrestacaoContasRepository`,
`PrestacaoService`/Impl, `PrestacaoController` (`/prestacoes`), DTOs (`RegistrarPrestacaoRecordDto(agenteId,
dataPrestacao, itens[{talaoId, quantidadeFolhas, finalizaTalao, observacoes}])`, `EstornoRecordDto(motivo)`,
`PrestacaoResponseDto`), `OperacaoAuditoria` (+ `PRESTACAO_REGISTRADA`, `PRESTACAO_ESTORNADA`, `RELATORIO_GERADO`),
`SpecificationsTemplate.PrestacaoSpec`, `WebSecurityConfigurations`, `MeController` (+ `/me/prestacoes`,
`/me/resumo`), `ExtratoTalaoDocument` (+ seção de prestações).

- [ ] Testes (`PrestacaoControllerTest`): `registraLoteECalculaTotal`, `talaoDeOutroAgente409`, `finalizaTalaoEncerraAssociacao`,
  `dataFutura422`, `estornoMarcaEReabreTalaoFinalizado`, `estornoDuplo409`, `agenteVeSoAsProprias`, `filtrosPorPeriodoEArea`.
- [ ] Ver falhar, implementar, ver passar; matriz de permissões atualizada.
- [ ] Commit `feat(prestacoes): prestação de contas com estorno`.

### Task 2: Painel (backend)

**Files:** `PainelService`/Impl, `PainelController` (`GET /painel?desde&ate&areaId&congregacaoId`), `PainelResponseDto`
(indicadores: folhasVendidas, arrecadado, taloesEntregues, taloesFinalizados, taloesDistribuidos, taloesComAgente,
taloesDisponiveis, agentesAtivos, agentesInativos, arrecadadoHoje, arrecadadoMes; séries: evolucaoMensal 12 meses,
porArea, porCongregacao (top 10), desempenhoAgentes (top 10), situacaoTaloes; ultimasPrestacoes (10)).
- [ ] Testes `PainelControllerTest`: `indicadoresIgnoramEstornadas`, `filtroPorAreaRestringe`, `evolucaoTemDozeMeses`.
- [ ] Commit `feat(painel): indicadores e séries do painel`.

### Task 3: Relatórios (backend)

**Files:** `pom.xml` (+ poi-ooxml), `RelatorioService`/Impl, `RelatorioController` (`GET /relatorios/{tipo}` com
`desde`, `ate`, `areaId`, `congregacaoId`, `agenteId`, `formato=json|pdf|xlsx`), `RelatorioDto` (titulo, filtros,
colunas, linhas, totais), `RelatorioPdfDocument`, `RelatorioExcelDocument`. Tipos: `ARRECADACAO_PERIODO` (lançamentos),
`POR_AGENTE`, `POR_AREA`, `POR_CONGREGACAO` (agrupados, com histórico mensal no 2 e 4), `GERAL` (resumo de Caruaru:
totais, por área, por congregação, por valor de talão).
- [ ] Testes `RelatorioControllerTest`: `cincoTiposEmJson`, `periodoMaiorQue366Dias422`, `totaisIguaisNosTresFormatos`
  (lê o PDF com PDFBox e o xlsx com POI), `geracaoAuditada`.
- [ ] Commit `feat(relatorios): cinco relatórios em tela, PDF e Excel`.

### Task 4: Contribuições (frontend)

**Files:** domínio/porta/casos de uso/API de prestações, `funcionalidades/contribuicoes/pagina-contribuicoes.tsx`
(lista com filtros na URL: período com atalhos Hoje/Mês, agente, área, congregação, estornadas),
`pagina-registrar-prestacao.tsx` (agente → talões com ele → folhas por talão + "acabou" → total de conferência →
confirmar), folha de estorno com motivo; menu "Contribuições" (ícone `HandCoins`); permissões `prestacoes:gerenciar`.
- [ ] Testes: `registrarMostraTotalParaConferencia`, `semFolhasNaoEnvia`, `estornoExigeMotivo`, `filtroHojeVaiParaApi`.
- [ ] Commit `feat(front): contribuições e estorno`.

### Task 5: Painel (frontend)

**Files:** `paginas/pagina-inicio.tsx` → painel com indicadores, filtros (período, área, congregação), gráficos SVG
(`componentes/graficos/`: barras, linha) e últimas prestações.
- [ ] Testes: `mostraIndicadores`, `filtroDeAreaRecarrega`, `graficoTemTabelaAcessivel`.
- [ ] Commit `feat(front): painel com indicadores e gráficos`.

### Task 6: Relatórios (frontend)

**Files:** `funcionalidades/relatorios/pagina-relatorios.tsx` (escolha do relatório, filtros, tabela, totais, botões PDF
e Excel), menu "Relatórios" (ícone `FileBarChart`).
- [ ] Testes: `trocaRelatorioEFiltros`, `baixarPdfEExcel`, `periodoInvalidoAvisa`.
- [ ] Commit `feat(front): relatórios`.

### Task 7: Área do agente — contribuições e histórico (frontend)

**Files:** `area-agente/pagina-minhas-contribuicoes.tsx`, `area-agente/pagina-meu-historico.tsx`, painel do agente com
totais do mês e do ano; menu do agente completo.
- [ ] Testes: `minhasContribuicoesListaETotal`, `historicoJuntaEntregasEPrestacoes`.
- [ ] Commit `feat(front): minhas contribuições e meu histórico`.

### Task 8: Documentação e verificação

- [ ] `./mvnw verify`, suíte do frontend, `docker compose up -d --build`, fumaça com curl, conferência no navegador.
- [ ] Commit `docs: fase 3`.
