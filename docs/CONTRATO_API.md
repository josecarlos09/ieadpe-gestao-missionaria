# Contrato da API — Fase 1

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
Perfis: `ADMIN`, `PASTOR`, `COORDENACAO`, `FINANCEIRO`, `AGENTE`. Situação: `ATIVO`, `INATIVO`.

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
| `GET /auditoria` | `usuarioLogin`, `operacao`, `entidade`, `registroId`, `desde`, `ate` (AAAA-MM-DD, inclusivas, até 366 dias), paginação | 200 página de `{ id, dataHora, usuarioLogin, operacao, entidade, registroId, antes, depois, resultado, ip }` |

Operações registradas na Fase 1: `LOGIN`, `LOGIN_FALHA`, `LOGOUT`, `USUARIO_CRIADO`, `USUARIO_ALTERADO`,
`USUARIO_INATIVADO`, `USUARIO_REATIVADO`, `SENHA_ALTERADA`, `SENHA_REDEFINIDA`. `antes`/`depois` nunca contêm senhas.
