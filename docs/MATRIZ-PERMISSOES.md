# Matriz de permissões

Perfis: **ADMIN**, **PASTOR**, **COORDENACAO**, **FINANCEIRO** (administrativos, com acesso idêntico por decisão da
coordenação em 09/12/2026) e **AGENTE** (agente missionário, somente os próprios dados).

Toda regra é aplicada no backend (`WebSecurityConfigurations` e serviços). O frontend apenas esconde o que o backend
já nega. A tabela da Fase 1 é verificada rota a rota pelo teste
`backend/src/test/java/Api/Missoes/configs/security/MatrizPermissoesIntegracaoTest.java`.

## Fase 1 (implementada)

| Rota | ADMIN / PASTOR / COORDENACAO / FINANCEIRO | AGENTE | Sem token |
|---|---|---|---|
| `POST /autenticacao/login` | público | público | público |
| `POST /autenticacao/logout` | sim | sim | 401 |
| `GET /usuarios/me` | sim | sim | 401 |
| `PUT /usuarios/me/senha` | sim | sim | 401 |
| `GET /usuarios`, `GET /usuarios/{id}` | sim | 403 | 401 |
| `POST /usuarios` | sim | 403 | 401 |
| `PUT /usuarios/{id}` | sim | 403 | 401 |
| `PATCH /usuarios/{id}/status` | sim | 403 | 401 |
| `PUT /usuarios/{id}/senha` | sim | 403 | 401 |
| `GET /auditoria` | sim | 403 | 401 |
| `POST/PUT/PATCH/DELETE /auditoria/**` | 403 (trilha somente leitura) | 403 | 401 |
| `GET /actuator/health/**` | público (detalhes só para administrativos) | público | público |
| `GET /actuator/metrics`, `/actuator/prometheus` | sim | 403 | 401 |

### Regras de serviço

- Ninguém altera o próprio perfil nem a própria situação (403).
- A redefinição de senha pela rota administrativa não vale para o próprio usuário: a própria senha é trocada em
  Minha conta, com a senha atual.
- O sistema sempre mantém pelo menos um ADMIN ativo (409 ao rebaixar ou inativar o último), inclusive com operações
  simultâneas (bloqueio `SELECT ... FOR UPDATE`).
- Mudança de senha, perfil ou situação invalida todos os tokens do usuário alterado; "Sair" encerra somente a sessão
  usada.
- Usuários não são excluídos: são inativados (preservam o histórico da auditoria).

## Visão geral do produto (fases seguintes)

| Funcionalidade | Administrativos | AGENTE |
|---|---|---|
| Gerenciar usuários e perfis | sim | não |
| Cadastrar, editar e inativar agentes | sim | não |
| Talões e associações | sim | não |
| Lançar e estornar prestação de contas | sim | não |
| Painel consolidado | sim | não (somente os próprios totais) |
| Relatórios, exportação e e-mail | sim | não |
| Importar planilhas | sim | não |
| Auditoria | sim | não |
| Ver os próprios dados, talões e prestações | sim | sim |
| Alterar o próprio perfil | não | não |
