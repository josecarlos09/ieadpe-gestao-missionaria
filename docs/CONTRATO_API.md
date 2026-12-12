# Contrato da API

Base: `/missoes` (via nginx: `http://<servidor>:<APP_PORT>/missoes`). JSON em UTF-8. Autenticação:
`Authorization: Bearer <token>` obtido em `POST /autenticacao/login`. Documentação interativa (somente com
`SWAGGER_ENABLED=true`): `/missoes/swagger-ui/index.html`.

## Erros

Todos os erros seguem o mesmo formato:

```json
{ "codigoErro": 409, "mensagemErro": "Já existe um usuário com este login.", "detalhesErro": { "login": "..." } }
```

| Código | Quando |
|---|---|
| 400 | validação (`detalhesErro` campo → mensagem), JSON malformado, filtro ou período inválido |
| 401 | sem token, token expirado, sessão encerrada, credencial alterada, usuário inativo; login recusado |
| 403 | perfil sem permissão; alterar o próprio perfil/situação |
| 404 | registro inexistente |
| 409 | login duplicado; último ADMIN ativo; registro bloqueado por outra operação |
| 412 | `If-Match` com versão desatualizada |
| 422 | regra de negócio (ex.: senha atual não confere) |
| 428 | alteração sem `If-Match` |
| 429 | limite de tentativas de login (`Retry-After` em segundos) |
| 503 | banco indisponível (`Retry-After`) |

Toda resposta traz `X-Request-Id` (o mesmo valor aparece nos logs da API).

## Autenticação

| Método e rota | Corpo | Resposta |
|---|---|---|
| `POST /autenticacao/login` | `{ "login", "senha" }` | 200 `{ token, tipo: "Bearer", expiraEmSegundos, usuario }` |
| `POST /autenticacao/logout` | — | 204; encerra só a sessão do token usado |

O login ignora maiúsculas e espaços nas pontas do usuário. Cinco erros seguidos do mesmo IP para o mesmo usuário
bloqueiam por 15 minutos (o bloqueio dobra a cada reincidência, até 24 horas).

## Minha conta (todos os perfis)

| Método e rota | Corpo | Resposta |
|---|---|---|
| `GET /usuarios/me` | — | 200 `Usuario` |
| `PUT /usuarios/me/senha` | `{ "senhaAtual", "novaSenha" }` | 204; todas as sessões do usuário são encerradas |

## Usuários (perfis administrativos)

`Usuario`: `{ id, login, nome, email, perfil, status, criadoEm, atualizadoEm, versao }`.
Perfis: `ADMIN`, `PASTOR`, `COORDENACAO`, `AGENTE`. Situação: `ATIVO`, `INATIVO`.

| Método e rota | Corpo / parâmetros | Resposta |
|---|---|---|
| `GET /usuarios` | `nome`, `login`, `perfil`, `status`, `page`, `size` (máx. 20), `sort` | 200 `{ content: Usuario[], page: { size, number, totalElements, totalPages } }` |
| `GET /usuarios/{id}` | — | 200 `Usuario` + `ETag: "<versao>"` |
| `POST /usuarios` | `{ login, nome, email?, perfil, senha }` | 201 `Usuario` + `Location` + `ETag` |
| `PUT /usuarios/{id}` | `If-Match: "<versao>"`; `{ login, nome, email?, perfil }` | 200 `Usuario` |
| `PATCH /usuarios/{id}/status` | `{ "status": "ATIVO" \| "INATIVO" }` | 200 `Usuario` |
| `PUT /usuarios/{id}/senha` | `{ "novaSenha" }` | 204 |

Regras: senha com 8 a 72 caracteres, letras e números, sem espaços; login com letras, números, `.`, `-`, `_`;
ninguém altera o próprio perfil ou situação nem redefine a própria senha por esta rota; sempre há pelo menos um ADMIN
ativo; mudar senha, perfil ou situação encerra as sessões do usuário alterado; usuários não são excluídos.

## Auditoria (perfis administrativos, somente leitura)

| Método e rota | Parâmetros | Resposta |
|---|---|---|
| `GET /auditoria` | `usuarioLogin` (começo do login), `operacao`, `resultado`, `entidade`, `registroId`, `desde`, `ate` (AAAA-MM-DD, inclusivas, até 366 dias), paginação | 200 página de `{ id, dataHora, usuarioLogin, operacao, entidade, registroId, resultado, temDetalhes, alteracao }` (IP e requisição ficam só no banco) |
| `GET /auditoria/{id}` | — | 200 `{ id, dataHora, usuarioLogin, operacao, entidade, registroId, resultado, antes, depois }` (antes/depois em JSON, credenciais mascaradas); 404 |

Operações registradas na Fase 1: `LOGIN`, `LOGIN_FALHA`, `LOGOUT`, `USUARIO_CRIADO`, `USUARIO_ALTERADO`,
`USUARIO_INATIVADO`, `USUARIO_REATIVADO`, `SENHA_ALTERADA`, `SENHA_REDEFINIDA`. `antes`/`depois` nunca contêm senhas.

Operações acrescentadas na Fase 2: `AREA_CRIADA`, `AREA_ALTERADA`, `CONGREGACAO_CRIADA`, `CONGREGACAO_ALTERADA`,
`AGENTE_CRIADO`, `AGENTE_ALTERADO`, `AGENTE_INATIVADO`, `AGENTE_REATIVADO`, `AGENTE_EXCLUIDO`, `AGENTE_ACESSO_CRIADO`,
`TALAO_CRIADO`, `TALAO_ALTERADO`, `TALAO_INATIVADO`, `TALAO_REATIVADO`, `TALAO_EXCLUIDO`, `TALAO_ASSOCIADO`,
`TALAO_TRANSFERIDO`, `TALAO_DEVOLVIDO`, `TALAO_FINALIZADO`.

## Áreas e congregações (perfis administrativos)

`CadastroApoio`: `{ id, nome, ativo, versao, area, totalCongregacoes }`. `area` (`{ id, nome, ativo }`) só na congregação (nula numa congregação antiga ainda sem área); `totalCongregacoes` só em `GET /areas`. Mesmas rotas para `/areas` e `/congregacoes`; o corpo da congregação leva `areaId` (obrigatório, área ativa).

| Método e rota | Corpo / parâmetros | Resposta |
|---|---|---|
| `GET /areas` | `nome` (sem acento), `ativo`, paginação | 200 página de `CadastroApoio` |
| `GET /areas/{id}` | — | 200 + `ETag` |
| `POST /areas` | `{ nome }` | 201; 409 `detalhesErro.nome` se o nome já existe (sem diferenciar maiúsculas) |
| `PUT /areas/{id}` | `If-Match`; `{ nome }` | 200 |
| `PATCH /areas/{id}/ativo` | `{ ativo }` | 200 |
| `DELETE /areas/{id}` | — | 204; 409 se congregações, agentes ou prestações usam a área (a mensagem diz quantos e sugere inativar) |
| `GET /congregacoes` | `nome`, `ativo`, `areaId`, paginação | 200 página de `CadastroApoio` com `area` |
| `POST /congregacoes`, `PUT /congregacoes/{id}` | `{ nome, areaId }` (PUT com `If-Match`) | 201/200; 400 `detalhesErro.areaId` sem área; 404 área inexistente; 422 área inativa |
| `DELETE /congregacoes/{id}` | — | 204; 409 se agentes ou prestações usam a congregação |

## Agentes missionários (perfis administrativos)

`Agente`: `{ id, nome, cpf?, telefone?, email?, congregacao: {id, nome}, area: {id, nome}, situacao, dataCadastro,
observacoes?, usuarioLogin?, quantidadeTaloesComAgente, versao }`. Situação: `ATIVO`, `INATIVO`.

| Método e rota | Corpo / parâmetros | Resposta |
|---|---|---|
| `GET /agentes` | `nome` (sem acento), `areaId`, `congregacaoId`, `situacao`, `comTalao` (true/false), paginação | 200 página |
| `GET /agentes/{id}` | — | 200 + `ETag` |
| `POST /agentes` | `{ nome, cpf?, telefone?, email?, congregacaoId, areaId, dataCadastro?, observacoes?, acesso?: { login, senha } }` | 201; com `acesso`, cria o usuário AGENTE na mesma transação |
| `PUT /agentes/{id}` | `If-Match`; mesmo corpo, sem `acesso` | 200 |
| `PATCH /agentes/{id}/situacao` | `{ situacao }` | 200; 409 se estiver com talão |
| `POST /agentes/{id}/acesso` | `{ login, senha }` | 200; 409 se já tem acesso |
| `DELETE /agentes/{id}` | — | 204; 409 se já recebeu talão |

CPF é opcional (11 dígitos válidos, único). Congregação e área inativas são recusadas (422).

## Talões (perfis administrativos)

`Talao`: `{ id, numero, valorFace, situacao, agenteAtual?: {id, nome}, observacoes?, criadoEm, versao }`.
`valorFace` ∈ {2, 10, 20, 50, 100}. Situação: `DISPONIVEL`, `COM_AGENTE`, `FINALIZADO`, `INATIVO`.

| Método e rota | Corpo / parâmetros | Resposta |
|---|---|---|
| `GET /taloes` | `numero`, `valorFace`, `situacao`, `agenteAtualId`, paginação | 200 página |
| `GET /taloes/{id}` | — | 200 + `ETag` |
| `POST /taloes` | `{ numero, valorFace, observacoes? }` | 201; 409 `detalhesErro.numero` se número + valor já existe |
| `PUT /taloes/{id}` | `If-Match`; mesmo corpo | 200; número/valor só mudam se nunca foi entregue (409) |
| `PATCH /taloes/{id}/ativo` | `{ ativo }` | 200; 409 se estiver com agente |
| `POST /taloes/{id}/associacao` | `{ agenteId, transferir }` | 200; 409 se já está com alguém e `transferir` ≠ true |
| `POST /taloes/{id}/associacao/encerrar` | `{ motivo: "DEVOLUCAO" \| "FINALIZACAO" }` | 200; 409 se não está com agente |
| `GET /taloes/{id}/associacoes` | — | 200 `[{ id, agente, inicio, fim?, motivoFim?, responsavel? }]`, mais recente primeiro |
| `DELETE /taloes/{id}` | — | 204; 409 se já foi entregue |
| `GET /taloes/{id}/extrato.pdf` | — | 200 `application/pdf` |

## Prestações de contas (perfis administrativos)

`Prestacao`: `{ id, talao: {id, numero, valorFace}, agente, congregacao, area, dataPrestacao, quantidadeFolhas,
valorUnitario, valorTotal, finalizaTalao, origem, observacoes?, registradoPor?, registradoEm }`. Folhas vendidas = valor recebido na data da prestação. Congregação e área são as do
agente no dia do lançamento. Não existe estorno (regra de 11/12/2026): prestação lançada errada é excluída e lançada de novo; não há edição.

| Método e rota | Corpo / parâmetros | Resposta |
|---|---|---|
| `POST /prestacoes` | `{ agenteId, dataPrestacao?, itens: [{ talaoId, quantidadeFolhas (1–1000), finalizaTalao, observacoes? }] }` | 201 `Prestacao[]`; tudo ou nada. 409 se algum talão não está com o agente; 422 data futura ou talão repetido; 400 quantidade < 1 |
| `GET /prestacoes` | `agenteId`, `talaoId`, `areaId`, `congregacaoId`, `desde`, `ate`, paginação | 200 página (mais recente primeiro); 422 se `ate` < `desde` |
| `GET /prestacoes/total` | mesmos filtros | 200 `{ quantidade, folhas, valor }` |
| `GET /prestacoes/{id}` | — | 200 |
| `DELETE /prestacoes/{id}` | — | 204; 404 se não existe (inclusive a segunda de duas exclusões simultâneas); 409 se a prestação finalizou o talão e o agente está inativo. Se ela finalizou o talão, ele volta a ficar com o agente. Auditoria `PRESTACAO_EXCLUIDA` com o retrato do que foi apagado |

## Painel (perfis administrativos)

`GET /painel?desde&ate&areaId&congregacaoId` (período vazio = mês corrente até hoje) → `{ desde, ate, indicadores:
{ folhasVendidas, arrecadado, quantidadePrestacoes, taloesEntregues, taloesFinalizados, taloesDistribuidos,
taloesComAgente, taloesDisponiveis, agentesAtivos, agentesInativos, arrecadadoHoje, arrecadadoMes }, evolucaoMensal:
[{ mes: "AAAA-MM", valor, folhas }] (12 meses terminando no mês de `ate`), porArea, porCongregacao,
desempenhoAgentes: [{ id, nome, valor, folhas }] (até 10), situacaoTaloes: [{ situacao, quantidade }],
ultimasPrestacoes: Prestacao[] }`.

## Relatórios (perfis administrativos)

Tipos: `arrecadacao-periodo` (aba "Por período"), `por-agente`, `por-area`, `por-congregacao`, `por-talao`, `geral`.
Filtros: `desde` e `ate` (obrigatórios, até `aplicacao.relatorios.periodo-maximo-dias` = 366 dias; senão 422),
`areaId`, `congregacaoId`, `agenteId` (um id que não existe: 404) e `talao` (número impresso no talão, sem espaços
nas pontas; um número que não existe: 404 "Talão nº X não encontrado."). A tela oferece só os recortes que fazem
sentido para cada relatório (por período: área, congregação e agente; por agente: área e congregação; por
congregação: área; por talão: número do talão, área, congregação e agente; por área e geral: só o período), e cada
aba guarda os próprios filtros. Área, congregação e agente são os gravados na prestação no dia em que foi registrada.

| Método e rota | Resposta |
|---|---|
| `GET /relatorios/{tipo}` | 200 `{ tipo, titulo, filtros, periodo, filtrosAplicados: [{ rotulo, valor }], resumo, colunas: [{ chave, titulo, tipo: texto\|moeda\|inteiro\|data }], linhas, totais, geradoEm, historico? }`; 404 tipo desconhecido. `resumo`: `{ valor, prestacoes, taloes, folhas, agentes, congregacoes, areas }` do recorte inteiro (talões, agentes, congregações e áreas sem repetição). Em `totais`, prestações, folhas e valor são somas das linhas; talões, agentes e congregações vêm do `resumo` (um talão em duas linhas conta uma vez). Não há subtotais: cada valor aparece uma vez na sua linha e outra no total geral. `por-congregacao` traz a coluna `area`; a soma das congregações de uma área é a linha dela em `por-area`. `por-talao`: uma linha por talão (e por agente, se o talão mudou de mãos) com `talao, agente, congregacao, valorFolha, ultima, prestacoes, folhas, valor`, na ordem do número. `historico` (só `por-agente` e `por-congregacao`): `{ meses: ["jan/2026"…], linhas: [{ rotulo, valores, total }], totais }`. `arrecadacao-periodo` acima de `aplicacao.relatorios.max-linhas` (10.000) prestações: 400 pedindo um período menor |
| `GET /relatorios/{tipo}/arquivo?formato=pdf\|xlsx` | 200 arquivo, montado do mesmo objeto da tela (mesmas linhas, totais e histórico); grava `RELATORIO_GERADO` na auditoria (`tipo, formato, filtros, linhas, valor`). PDF: moldura institucional em todas as páginas (logomarca, igreja, Secretaria de Missões, título, período; rodapé com emissão e "Página X de Y"), ficha (período, filtros, gerado em, emitido por), indicadores, tabela com cabeçalho repetido a cada página e total geral; paisagem quando as colunas não cabem. Excel: identificação, ficha e resumo em pares rótulo/valor, tabela com números e datas como células numéricas, larguras medidas pelo conteúdo, filtro automático, linha "Total"; impressão em A4 ajustada à largura com o cabeçalho repetido |

O envio de relatórios por e-mail foi retirado em 11/12/2026 (as rotas `/emails` não existem mais). Os registros
antigos de `EMAIL_ENVIADO`/`EMAIL_FALHOU` continuam no histórico de operações, que é somente leitura.

## Recuperação de senha (pública)

| Método e rota | Resposta |
|---|---|
| `GET /autenticacao/recuperacao/disponivel` | 200 `{ habilitado }` (SMTP configurado) |
| `POST /autenticacao/recuperacao` | corpo `{ identificador }` (login ou e-mail) → 202 sempre, exista ou não o cadastro. Link válido por 30 min, uso único, no máximo 3 pedidos por hora por usuário |
| `POST /autenticacao/recuperacao/redefinir` | corpo `{ token, novaSenha }` → 204; encerra as sessões abertas. 422 link inválido, usado ou expirado; 400 senha fora da regra |

## Importação de planilhas (perfis administrativos)

Tipos: `AGENTES`, `TALOES`, `PRESTACOES`. Arquivo `.xlsx` até 5 MB e 5.000 linhas (primeira aba; cabeçalho na
primeira linha preenchida). Nada é gravado antes da confirmação; a confirmação confere tudo de novo, na transação.

| Método e rota | Resposta |
|---|---|
| `GET /importacoes/modelo/{tipo}` | 200 planilha modelo (abas Dados e Instruções) |
| `POST /importacoes` | multipart `tipo`, `arquivo` → 201 `Importacao` (`situacao: ENVIADA`, `colunas`, `mapeamento` sugerido, `campos`); 422 arquivo que não é .xlsx ou grande demais |
| `POST /importacoes/{id}/previa` | corpo `{ mapeamento: { campo: coluna } }` → 200 `Importacao` `VALIDADA` com `linhasValidas`, `linhasDuplicadas`, `linhasErro` |
| `GET /importacoes/{id}/linhas?situacao=VALIDA\|DUPLICADA\|ERRO\|IMPORTADA` | paginação → 200 página de `{ numeroLinha, dados, situacao, mensagens }` |
| `POST /importacoes/{id}/confirmacao` | corpo `{ confirmarRepeticao? }` → 200 `Importacao` `CONCLUIDA`; 409 se o mesmo arquivo já foi importado e `confirmarRepeticao` não veio `true` |
| `POST /importacoes/{id}/descarte` | 200 `Importacao` `DESCARTADA` |
| `GET /importacoes`, `GET /importacoes/{id}` | 200 página / `Importacao` (com `jaImportado`) |

Regras: agente duplicado (mesmo nome na mesma congregação, ou mesmo CPF), talão duplicado (número + valor de face)
e prestação duplicada (mesma data, talão, agente e folhas) não entram. Área ou congregação inexistente na
importação de agentes é cadastrada (avisado na prévia). Prestação importada tem origem `IMPORTACAO`.

## Área do agente (somente AGENTE)

| Método e rota | Resposta |
|---|---|
| `GET /me/agente` | 200 `Agente`; 404 se o usuário ainda não foi ligado a um cadastro |
| `GET /me/taloes` | `situacao?`, paginação → 200 página de `{ id, numero, valorFace, situacao, comigo }` |
| `GET /me/taloes/{id}` | 200; 404 se o talão nunca esteve com o agente |
| `GET /me/taloes/{id}/associacoes` | 200, somente os períodos do próprio agente |
| `GET /me/taloes/{id}/extrato.pdf` | 200 `application/pdf`, somente os próprios períodos |
| `GET /me/prestacoes` | `desde?`, `ate?`, paginação → 200 página das próprias prestações (sem quem lançou) |
| `GET /me/resumo` | 200 `{ taloesComigo, folhasMes, valorMes, folhasAno, valorAno, valorTotal }` |
| `GET /me/entregas` | 200 `[{ id, talao, inicio, fim?, motivoFim? }]`, todas as vezes que recebeu um talão |
