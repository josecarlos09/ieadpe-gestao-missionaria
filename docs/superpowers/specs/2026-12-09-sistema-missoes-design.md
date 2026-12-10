# Sistema de Gestão do Departamento de Missões — IEADPE Filial Caruaru

Documento de design e análise inicial (seção 16 do prompt do MVP e comparativo da seção 17.12).
Data: 09/12/2026. Situação: aguardando aprovação.

---

## 1. Intenção

A coordenação do Departamento de Missões controla hoje agentes missionários, talões de contribuição e arrecadação em
planilhas. O sistema substitui essas planilhas por uma plataforma única, com persistência real, controle de acesso,
relatórios institucionais (PDF e Excel), envio por e-mail, importação do histórico existente e trilha de auditoria.

O sucesso é medido pela coordenação conseguir fazer o fechamento mensal (prestações de contas, totais por agente,
área e congregação) inteiramente no sistema, com números que batem com a conferência manual.

### Objetivos
- Registrar e consultar agentes, talões, associações e prestações de contas.
- Calcular arrecadação por agente, talão, área, congregação e período, com totais consistentes.
- Gerar relatórios PDF e Excel com identidade institucional e enviá-los por e-mail.
- Importar as planilhas atuais com validação, pré-visualização e detecção de duplicidade.
- Isolar totalmente os dados de cada agente missionário.

### Não objetivos (MVP)
- Agente registrar vendas no sistema (ele apenas consulta).
- Controle individual de cada folha pelo número (a quantidade de folhas por talão é irrelevante para o processo).
- Pagamentos online, aplicativo nativo, multi-filial.

### Antiobjetivos (fracasso mesmo que "funcione")
- Totais de relatório que divergem entre tela, PDF e Excel.
- Um agente conseguir ver qualquer dado de outro agente.
- Alteração silenciosa de valores já lançados (perda do histórico financeiro).
- Importação que duplica prestações de contas.
- Uso de logotipo não autorizado ou redesenhado.

---

## 2. Regras do domínio (confirmadas pelo responsável em 09/12/2026)

1. Cada talão tem **um número** e **um único valor de face**: R$ 2, 10, 20, 50 ou 100.
2. Cada folha é destacável: uma parte fica com o contribuinte; a outra volta com o agente.
3. A coordenação só fica sabendo de uma venda quando o agente **presta contas** (traz as partes e o dinheiro).
   Portanto vendido, entregue e arrecadado são o mesmo momento: a data da prestação de contas.
4. A prestação de contas acontece **no fim do mês ou quando o talão acaba**. Folhas não vendidas continuam com o
   agente no mês seguinte; o mesmo talão recebe novas prestações.
5. Quem lança dados: ADMIN, PASTOR, COORDENAÇÃO e FINANCEIRO. O agente nunca lança nada.
6. Perfil adicional **FINANCEIRO**, com acesso igual a ADMIN, PASTOR e COORDENAÇÃO.

### Definições dos indicadores (proposta, a validar)
| Indicador | Definição |
|---|---|
| Folhas vendidas (dia/mês) | Soma de `quantidade_folhas` das prestações não estornadas no período |
| Talões entregues (período) | Quantidade de talões distintos com ao menos uma prestação no período |
| Talões finalizados (período) | Talões cuja prestação final ocorreu no período |
| Talões distribuídos (período) | Associações talão-agente iniciadas no período |
| Arrecadado (período) | Soma de `valor_total` das prestações não estornadas no período |
| Agentes ativos | Agentes com situação ATIVO na data da consulta |

O prompt fala em "talões vendidos no dia". Como o sistema não conhece folhas por talão, propomos exibir
**folhas vendidas** e **talões entregues** como indicadores separados (ver pendência P2).

---

## 3. Abordagens consideradas

| Abordagem | Vantagens | Desvantagens | Decisão |
|---|---|---|---|
| A. Projeto novo seguindo os padrões da referência (Boot 4) | Nasce limpo, sem domínio de cestas; mesma engenharia | Fase 1 um pouco mais longa | **Escolhida** |
| B. Copiar o repositório da referência e remover o domínio | Base pronta mais rápido | 28 migrações e regras de fichas/estoque/entregador a remover; alto risco de resíduo; o prompt proíbe copiar o domínio | Descartada |
| C. Spring MVC com páginas no servidor (Thymeleaf) | Menos peças | Contraria o frontend React da referência | Descartada |

A abordagem A foi recomendada e assumida após a decisão do responsável de usar Spring Boot 4 (a referência já
possui uma linha Boot 4.2.0 validada, então os padrões são trazidos dela e não da linha 3.5).

---

## 4. Comparativo técnico (seção 17.12)

Referência analisada: `Desktop\cesta-basica-main\backend\CestaBasica` (linha Spring Boot 4.2.0, 877 testes passando no
último relatório Surefire) e `Desktop\cesta-basica-git` (linha 3.5.16 versionada em git; frontend idêntico).

| Item | Bruno Cestas Básicas | Sistema Missionário | Decisão |
|---|---|---|---|
| Java | 21 | 21 | Reutilizar |
| Spring Boot | 4.2.0 (linha nova) / 3.5.16 (linha git) | 4.2.0 | Reutilizar a linha 4 (decisão do responsável). O prompt citava 3.3.5, que não é a versão real da referência |
| Build | Maven (wrapper) | Maven (wrapper) | Reutilizar |
| Frontend | React 19, TypeScript 6, Vite 8, TanStack Query 5 e Table 9, Tailwind 4, react-hook-form + zod, Radix Slot + cva, sonner, lucide, date-fns, react-router 8; pnpm 9.12; Node 22.22+ | Mesmo | Reutilizar, incluindo a organização em camadas (domain, application, infrastructure, presentation) |
| PostgreSQL | 17 (`postgres:17.12-alpine`), usuário só-DML para a API, Flyway com o dono | Mesmo | Reutilizar |
| Migrations | Flyway (`spring-boot-starter-flyway`) | Mesmo | Reutilizar |
| Segurança | Spring Security, JWT jjwt 0.12.6 stateless, BCrypt, filtro JWT, entry point e access denied próprios, limite de tentativas de login (Redis com queda para PostgreSQL), filtro de origem | Mesmo | Adaptar: perfis ADMIN, PASTOR, COORDENACAO, FINANCEIRO, AGENTE; isolamento por agente autenticado |
| Redis | 7.4 (`redis:7.4.9-alpine`): contadores de login e cache do painel | Mesmo uso | Reutilizar (decisão do responsável) |
| Persistência | Spring Data JPA, entidades `*Model`, `@Version` para concorrência, repositórios `repositorys` | Mesmo | Reutilizar a convenção de nomes da referência |
| DTOs | Records `*RecordDto` (entrada) e `*ResponseDto` (saída), `ResponsePageDto` | Mesmo | Reutilizar |
| Filtros | specification-arg-resolver 4.2.1 + `SpecificationsTemplate`, specs próprias (busca sem acento, período) | Mesmo | Reutilizar |
| Erros | `GlobalExceptionHandler`, `ErroRecordResponse`, exceções de domínio (NotFound, RegraNegocio, Duplicidade, ConflitoEstado, PermissaoNegada) | Mesmo | Reutilizar |
| PDF | OpenPDF 3.0.6 (`documents/*Document`), cabeçalho institucional | Mesmo | Adaptar ao visual missionário |
| Excel | Não existe | Apache POI (`poi-ooxml`) | Novo, aprovado: geração de .xlsx formatado e leitura das planilhas na importação |
| E-mail | Não existe | `spring-boot-starter-mail` (SMTP por variáveis de ambiente) | Novo, aprovado |
| Documentação API | springdoc 3.2.1 (Swagger só no perfil dev) | Mesmo | Reutilizar |
| Observabilidade | Actuator, Micrometer Prometheus, logs estruturados | Mesmo | Reutilizar |
| Resiliência | Não usa Resilience4j | `resilience4j-spring-boot4` 2.4.0 | Novo, decisão do responsável: retry com espera crescente e circuit breaker no envio de e-mail (SMTP externo). Falha definitiva fica registrada e pode ser reenviada |
| Docker | db + redis + backend + frontend (nginx), redes `borda` e `dados` (internal), Caddy opcional para HTTPS, scripts de backup/restauração | Mesmo | Reutilizar |
| Testes back | JUnit 5, spring-security-test, Testcontainers (PostgreSQL), PDFBox para ler PDFs gerados, testes de matriz de permissões | Mesmo | Reutilizar e ampliar (Excel, importação, e-mail com servidor SMTP de teste) |
| Testes front | Vitest, Testing Library, jsdom, teste de contraste WCAG | Mesmo | Reutilizar |
| Análise estática | SpotBugs + FindSecBugs, PMD, OWASP Dependency-Check | Mesmo | Reutilizar |

---

## 5. Arquitetura

```
Navegador ──HTTP(S)──► [Caddy opcional, HTTPS] ──► frontend (nginx :8080)
                                                   ├─ /          → SPA React
                                                   └─ /missoes/  → backend (Spring Boot :8088)
                                                                    ├─► db (PostgreSQL 17)
                                                                    ├─► redis (Redis 7.4)
                                                                    └─► servidor SMTP externo
```

- Um único ponto de entrada (porta do nginx). Banco e Redis sem porta publicada em produção.
- API REST stateless com JWT, contexto `/missoes`.
- Monorepo em `SAAS-Missões/`: `backend/`, `frontend/`, `docker-compose*.yml`, `scripts/docker/`, `infra/`, `docs/`.

### Pacotes do backend (convenção da referência)
`Api.Missoes`: `configs` (incl. `security`), `controllers`, `documents` (PDF e Excel), `dtos`, `enums`, `exceptions`,
`models`, `repositorys`, `services` + `services/impl`, `specifications`, `utils`, `validates`.

### Isolamento do agente
- O token identifica o usuário; o serviço resolve o agente a partir do usuário autenticado no servidor.
- Endpoints do agente ficam em `/me/...` (meus dados, meus talões, minhas prestações) e nunca recebem ID de agente.
- Endpoints administrativos (`/agentes`, `/taloes`, `/prestacoes`, `/relatorios`, `/importacoes`, `/auditoria`,
  `/usuarios`, `/emails`) exigem um dos quatro perfis administrativos.
- Testes de matriz de permissões cobrem cada endpoint com cada perfil.

---

## 6. Modelagem de dados (inicial)

Valores monetários: `NUMERIC(12,2)` no banco e `BigDecimal` no Java. Datas: `TIMESTAMPTZ` / `DATE`. Chaves: UUID.

| Tabela | Campos principais | Regras |
|---|---|---|
| `tb_usuario` | id, nome, login (único), email, senha_hash, perfil, status, criado_em, versao | Perfil é enum; usuário não altera o próprio perfil nem status |
| `tb_area` | id, nome (único), ativo | |
| `tb_congregacao` | id, nome (único), ativo | Independente da área (decisão de 09/12/2026) |
| `tb_agente` | id, nome, cpf (opcional, único quando presente), telefone, email, congregacao_id, area_id, situacao, data_cadastro, observacoes, usuario_id (único, opcional), versao | Congregação e área informadas no cadastro do agente. Pode existir sem talão; com histórico financeiro só pode ser inativado |
| `tb_talao` | id, numero (informado pelo usuário, nunca gerado; único por valor de face), valor_face (CHECK em 2, 10, 20, 50, 100), situacao (DISPONIVEL, COM_AGENTE, FINALIZADO, INATIVO), agente_atual_id, observacoes, criado_em, versao | |
| `tb_associacao_talao` | id, talao_id, agente_id, inicio, fim, motivo_fim (DEVOLUCAO, TRANSFERENCIA, FINALIZACAO), responsavel_id | Índice único parcial: um talão com uma associação aberta (`fim IS NULL`). Transferência permitida antes de acabar: encerra a associação atual e abre outra na mesma transação; prestações anteriores continuam com o agente anterior |
| `tb_prestacao_contas` | id, talao_id, agente_id, congregacao_id, area_id, data_prestacao, quantidade_folhas (>0), valor_unitario, valor_total, finaliza_talao, origem (MANUAL, IMPORTACAO), importacao_id, observacoes, registrado_por, registrado_em, estorno_de_id, estornada | Imutável. `valor_total = quantidade_folhas * valor_unitario` (CHECK). Correção por estorno + novo lançamento. Congregação e área copiadas na data do lançamento para preservar o histórico |
| `tb_importacao` | id, arquivo_nome, arquivo_hash, tipo, status, linhas_total, linhas_importadas, linhas_rejeitadas, mapeamento (JSONB), usuario_id, criado_em, concluido_em | Hash evita reimportar o mesmo arquivo sem confirmação |
| `tb_importacao_linha` | id, importacao_id, numero_linha, dados (JSONB), situacao, mensagens | Relatório de erros |
| `tb_envio_email` | id, relatorio, formato, filtros (JSONB), destinatario, assunto, situacao, erro, usuario_id, enviado_em | |
| `tb_auditoria` | id, usuario_id, data_hora, operacao, entidade, registro_id, antes (JSONB), depois (JSONB), resultado, ip | Somente inserção (permissões de banco como na referência) |
| `tb_tentativa_login` | como na referência | Queda do Redis |

Índices previstos: `prestacao(data_prestacao)`, `prestacao(agente_id, data_prestacao)`, `prestacao(area_id, data_prestacao)`,
`prestacao(congregacao_id, data_prestacao)`, `talao(numero)`, `agente(nome)` com busca sem acento.

Duplicidade na importação: chave natural `(talao, data_prestacao, quantidade_folhas, agente)`; linhas que batem com
uma prestação existente vão para análise, nunca são gravadas automaticamente.

---

## 7. Módulos e funcionalidades

| Módulo | Funcionalidades |
|---|---|
| Autenticação | Login, expiração de sessão, troca de senha, limite de tentativas |
| Usuários | CRUD de usuários administrativos, ativar/inativar, redefinir senha |
| Cadastros de apoio | Áreas, congregações |
| Agentes | CRUD, inativação, filtros (nome, congregação, área, situação, talão, período de cadastro), criação do acesso do agente |
| Talões | CRUD, inativação, associação e devolução, histórico de associações, filtros, extrato em PDF |
| Prestação de contas | Lançamento, estorno com motivo, histórico por talão e agente |
| Painel | Indicadores da seção 2, evolução mensal, comparação entre períodos, últimas operações; filtros por data, área, congregação, agente |
| Relatórios | Arrecadação por período, por agente, por área, por congregação, geral de Caruaru; tela, PDF e Excel; limites de período e paginação |
| E-mail | Envio de relatório gerado como anexo, histórico, reenvio |
| Importação | Upload .xlsx, detecção de colunas, mapeamento, pré-visualização, validação, duplicidades, confirmação transacional, histórico |
| Auditoria | Consulta filtrada da trilha |
| Área do agente | Meus dados, meus talões, minhas prestações, totais do próprio agente |

---

## 8. Matriz de permissões

| Funcionalidade | ADMIN | PASTOR | COORDENAÇÃO | FINANCEIRO | AGENTE |
|---|---|---|---|---|---|
| Gerenciar usuários e perfis | Sim | Sim | Sim | Sim | Não |
| Cadastrar/editar/inativar agentes | Sim | Sim | Sim | Sim | Não |
| Talões e associações | Sim | Sim | Sim | Sim | Não |
| Lançar e estornar prestação de contas | Sim | Sim | Sim | Sim | Não |
| Painel consolidado | Sim | Sim | Sim | Sim | Não (vê só os próprios totais) |
| Relatórios, exportação e e-mail | Sim | Sim | Sim | Sim | Não |
| Importar planilhas | Sim | Sim | Sim | Sim | Não |
| Auditoria | Sim | Sim | Sim | Sim | Não |
| Ver os próprios dados, talões e prestações | Sim | Sim | Sim | Sim | Sim |
| Alterar o próprio perfil | Não | Não | Não | Não | Não |

Os quatro perfis administrativos têm o mesmo acesso, conforme decidido. Proteções mantidas: nenhum usuário altera o
próprio perfil ou status; o sistema impede inativar o último usuário ADMIN ativo (padrão "último gerente" da referência);
somente perfis administrativos atribuem perfis.

---

## 9. Fluxos principais

1. **Implantação:** ADMIN entra com o usuário inicial (variáveis de ambiente) e cadastra áreas, congregações e usuários.
   Importa as planilhas existentes.
2. **Distribuição:** coordenação cadastra o talão (número, valor) e associa a um agente.
3. **Prestação de contas:** agente traz partes e dinheiro; coordenação ou financeiro busca o agente, vê os talões com
   ele, lança a quantidade de folhas por talão e marca "finalizado" quando acabou. O sistema mostra o total para conferência
   com o dinheiro antes de confirmar.
4. **Fechamento mensal:** relatório geral do mês, exportação, envio por e-mail ao pastor.
5. **Agente:** entra no sistema e consulta seus talões, prestações e total.

---

## 10. Identidade visual

Fonte de referência: o impresso do talão (foto de 09/12/2026). Elementos observados: azul royal predominante, mãos com
mapa-múndi, faixa de bandeiras de países, logotipo "agentes missionários IEADPE", selo "Assembleia de Deus Pernambuco
Filial Caruaru", lema "Doe para semear, semeie para salvar.".

Proposta:
- Paleta derivada do impresso: azul royal profundo para moldura e ações, azul médio para realce, branco e cinza-azulado
  para superfícies; cores semânticas (sucesso, atenção, erro) com contraste WCAG AA verificado por teste, como na referência.
- Tipografia: a da referência (Sora para títulos, Inter para texto), já validada em legibilidade.
- Temática missionária discreta: lema no login e no rodapé dos relatórios; um motivo gráfico sutil de meridianos e
  paralelos no fundo do login e no cabeçalho dos PDFs. Sem reprodução da arte impressa.
- Logotipos: usados somente a partir de arquivos oficiais fornecidos pela coordenação. Até lá, o sistema exibe o nome
  institucional em texto ("IEADPE — Filial Caruaru · Departamento de Missões").
- Telas no mesmo sistema de componentes da referência (menu lateral, cabeçalho de página, tabelas com filtros, formulários
  em etapas, avisos com sonner, confirmação de ações destrutivas).

---

## 11. Plano de execução

Cada fase: plano detalhado, implementação com testes, execução dos testes, revisão, demonstração ao responsável.

| Fase | Entregas |
|---|---|
| 1. Estrutura e segurança | Monorepo, backend Boot 4.2 com pacotes e configurações da referência, Flyway (usuário, área, congregação, auditoria, tentativas), JWT + Redis, perfis e matriz de permissões com testes, frontend com tema institucional, login, layout, painel inicial vazio, Docker Compose (db, redis, backend, frontend), README |
| 2. Gestão operacional | Áreas, congregações, agentes, talões, associações, filtros e paginação, área do agente (`/me`), extrato do talão em PDF |
| 3. Financeiro e relatórios | Prestação de contas e estorno, painel com indicadores, cinco relatórios em tela, PDF e Excel, testes de consistência entre os três |
| 4. Integrações e implantação | Importação de planilhas, envio por e-mail, consulta de auditoria, testes integrados, backup/restauração, documentação final |

---

## 12. Riscos

| Risco | Impacto | Mitigação |
|---|---|---|
| Planilhas atuais com formatos inconsistentes | Importação lenta ou incompleta | Mapeamento de colunas, pré-visualização, relatório de erros, testes com cópias reais |
| Definição de indicadores divergente do entendimento da coordenação | Painel desacreditado | Validar definições da seção 2 antes da Fase 3 |
| Logotipos sem autorização formal | Uso indevido de marca | Usar apenas arquivos fornecidos; texto institucional enquanto não houver |
| Spring Boot 4 recente para bibliotecas de terceiros | Incompatibilidades | Mesmas versões já validadas na referência Boot 4 (877 testes) |
| Dados pessoais (CPF, telefone) | LGPD | CPF opcional, acesso restrito, auditoria, nada sensível em logs |
| Entrega de e-mails (spam) | Relatórios não chegam | SMTP autenticado com SPF/DKIM do domínio; registro de falha e reenvio |
| Lançamento errado de prestação | Total incorreto | Conferência antes de confirmar; correção apenas por estorno auditado |

---

## 13. Pendências para a coordenação

| # | Pendência | Bloqueia |
|---|---|---|
| P1 | Cópia das planilhas atuais (agentes, talões, arrecadação) | Fase 4 (importação) |
| P2 | Validar as definições de indicadores da seção 2, em especial "talões vendidos" e "talões entregues" | Fase 3 |
| P3 | Lista de áreas e congregações (resolvido: congregação e área são escolhidas no cadastro do agente) | Fase 2 |
| P4 | Arquivos oficiais e autorização de uso dos logotipos | Acabamento visual |
| P5 | O "PDF do talão" pedido no prompt: o talão é impresso por gráfica. Propomos um **extrato do talão** (número, valor, agente, associações e prestações). Confirmar se é isso | Fase 2 |
| P6 | Resolvido: transferência permitida | - |
| P7 | Número informado, não gerado (resolvido). Unicidade por (número, valor de face) é decisão do projetista; confirmar se um número pode se repetir no mesmo valor | Fase 2 |
| P8 | CPF do agente é necessário? | Fase 2 |
| P9 | Conta de e-mail/SMTP a ser usada para envio | Fase 4 |

---

## 13-A. Acréscimos do "Prompt Master" (aprovados em 09/12/2026)

Conflitos com decisões anteriores: prevalece a decisão do responsável (Spring Boot 4; perfil FINANCEIRO; valor
registrado = recebido na prestação de contas, sem separar "previsto/entregue/conferido").

| Área | Acréscimo | Fase |
|---|---|---|
| Login | Mostrar/ocultar senha; recuperação de senha por e-mail (token de uso único, expira em 30 min; a opção só aparece quando o SMTP estiver configurado) | 4 |
| Visual | Revisão completa do tema: motivo de meridianos/paralelos discreto, lema, raios menores, tabelas em primeiro plano, cards só onde agregam | 2 |
| Menu administrativo | Dashboard, Agentes, Talões, Contribuições, Relatórios, Importação, Histórico de Operações, Configurações (áreas, congregações, usuários) | 2–4 |
| Menu do agente | Meu Painel, Meu Cadastro, Meu Talão, Minhas Contribuições, Meu Histórico | 2–3 |
| Painel | Talões emitidos, em andamento (com agente), entregues no período; agentes ativos e inativos; contribuições do dia e do mês; total por área e congregação. Gráficos: evolução mensal, comparativo de áreas, por congregação, desempenho dos agentes, situação dos talões | 3 |
| Relatórios | Filtro "Hoje"; relatório 1 também filtra por área e congregação; relatórios 2 e 4 trazem histórico por período; geração registrada na auditoria | 3 |
| E-mail | Assunto e mensagem opcional informados pelo usuário | 4 |

---

## 14. Decisões tomadas pelo projetista (podem ser revistas)

- Abordagem A (projeto novo com padrões da referência Boot 4).
- Spring Boot 4.2.0 com as mesmas versões de bibliotecas da referência Boot 4.
- Prestação de contas imutável com estorno, e cópia de congregação e área no lançamento.
- Endpoints `/me` para o agente, sem ID na requisição.
- Proteção do último ADMIN ativo.
- Resilience4j aplicado ao envio de e-mail (retry + circuit breaker).
- Número do talão único por valor de face.
- Extrato do talão em PDF no lugar de reprodução da arte impressa (pendente P5).
