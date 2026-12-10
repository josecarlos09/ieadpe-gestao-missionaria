# Matriz de permissões

Perfis: **ADMIN**, **PASTOR**, **COORDENACAO**, **FINANCEIRO** (administrativos, com acesso idêntico por decisão da
coordenação em 09/12/2026) e **AGENTE** (agente missionário, somente os próprios dados).

Toda regra é aplicada no backend (`WebSecurityConfigurations` e serviços). O frontend apenas esconde o que o backend
já nega. As tabelas das Fases 1 e 2 são verificadas rota a rota pelo teste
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

## Fase 2 (implementada)

| Rota | Administrativos | AGENTE | Sem token |
|---|---|---|---|
| `GET/POST /areas`, `GET/PUT /areas/{id}`, `PATCH /areas/{id}/ativo` | sim | 403 | 401 |
| `GET/POST /congregacoes`, `GET/PUT /congregacoes/{id}`, `PATCH /congregacoes/{id}/ativo` | sim | 403 | 401 |
| `GET/POST /agentes`, `GET/PUT/DELETE /agentes/{id}`, `PATCH /agentes/{id}/situacao`, `POST /agentes/{id}/acesso` | sim | 403 | 401 |
| `GET/POST /taloes`, `GET/PUT/DELETE /taloes/{id}`, `PATCH /taloes/{id}/ativo` | sim | 403 | 401 |
| `POST /taloes/{id}/associacao`, `POST /taloes/{id}/associacao/encerrar`, `GET /taloes/{id}/associacoes`, `GET /taloes/{id}/extrato.pdf` | sim | 403 | 401 |
| `GET /me/agente`, `GET /me/taloes`, `GET /me/taloes/{id}`, `GET /me/taloes/{id}/associacoes`, `GET /me/taloes/{id}/extrato.pdf` | 403 | sim (somente os próprios) | 401 |

## Fase 3 (implementada)

| Rota | Administrativos | AGENTE | Sem token |
|---|---|---|---|
| `GET/POST /prestacoes`, `GET /prestacoes/total`, `GET /prestacoes/{id}`, `POST /prestacoes/{id}/estorno` | sim | 403 | 401 |
| `GET /painel` | sim | 403 | 401 |
| `GET /relatorios/{tipo}`, `GET /relatorios/{tipo}/arquivo` | sim | 403 | 401 |
| `GET /me/prestacoes`, `GET /me/resumo`, `GET /me/entregas` | 403 | sim (somente os próprios) | 401 |

## Fase 4 (implementada)

| Rota | Administrativos | AGENTE | Sem token |
|---|---|---|---|
| `GET/POST /emails`, `GET /emails/configuracao`, `POST /emails/{id}/reenvio` | sim | 403 | 401 |
| `GET/POST /importacoes`, `GET /importacoes/{id}`, `GET /importacoes/{id}/linhas`, `POST /importacoes/{id}/previa\|confirmacao\|descarte`, `GET /importacoes/modelo/{tipo}` | sim | 403 | 401 |
| `GET /autenticacao/recuperacao/disponivel`, `POST /autenticacao/recuperacao`, `POST /autenticacao/recuperacao/redefinir` | público | público | público |

Conferido por `MatrizPermissoesIntegracaoTest` (420 combinações de rota × perfil).

### Regras de serviço da Fase 3

- Prestação só para talão que está com o agente informado (bloqueio pessimista no talão); senão 409 e nada é gravado.
- Prestação não é editada nem excluída: o estorno marca a linha (motivo, quem, quando) e a tira de todas as somas.
  Estorno duplo, inclusive simultâneo, recebe 409. Estornar a prestação que finalizou o talão o devolve ao agente.
- Relatórios em tela, PDF e Excel saem do mesmo objeto (totais iguais); gerar arquivo fica na auditoria.

### Regras de serviço da Fase 2

- Áreas e congregações não são excluídas: são inativadas (somem das opções, ficam nos cadastros antigos).
- Agente com talão em mãos não pode ser inativado (409). Agente só é excluído se nunca recebeu talão; se tinha
  acesso, o usuário dele é inativado.
- Um talão tem no máximo uma associação aberta (índice único parcial + bloqueio pessimista). Entregar um talão que
  já está com outro agente só acontece com `transferir: true`; sem isso, 409.
- Número e valor do talão só mudam enquanto ele nunca foi entregue. Número + valor é único.
- O agente vê apenas os períodos em que o talão esteve com ele; depois de transferido, não vê o novo portador.
  Talão que nunca esteve com ele responde 404 (não revela que existe).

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
