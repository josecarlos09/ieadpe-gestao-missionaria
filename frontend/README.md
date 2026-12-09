# Frontend CestaBasica

Interface web do sistema CestaBasica: React 19 + TypeScript + Vite, organizada em **Clean Architecture**.

## Como rodar

Pré-requisitos: Node 22.22+ e pnpm 9. A API precisa estar rodando em `http://localhost:8087` (veja [`../backend/README.md`](../backend/README.md)).

```bash
cd frontend
pnpm install
cp .env.example .env.local   # endereço da API (o padrão já serve em desenvolvimento)
pnpm dev                     # http://localhost:5173
```

O Vite encaminha `/cesta-basica` para a API (proxy em `vite.config.ts`), então não há CORS em desenvolvimento. Para apontar para outra API: `API_PROXY_TARGET=http://outro-host:8087 pnpm dev`.

| Comando           | O que faz                                      |
| ----------------- | ---------------------------------------------- |
| `pnpm dev`        | Servidor de desenvolvimento                    |
| `pnpm build`      | Checa os tipos e gera `dist/`                  |
| `pnpm verificar`  | Tipos + lint + testes (rode antes de abrir PR) |
| `pnpm test:watch` | Testes em modo observação                      |
| `pnpm format`     | Formata com Prettier                           |

### Testar cada perfil

O menu e os botões mudam conforme o perfil de quem entra; o perfil vem na resposta do login. Para testar outro perfil, entre como gerente, cadastre a pessoa em **Usuários** e entre com ela.

| Perfil     | O que faz na tela                                                                                                             |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------- |
| GERENTE    | Tudo: vendas, entregas, devoluções, cadastros, financeiro, relatórios e usuários.                                             |
| FINANCEIRO | Registra vendas (para qualquer pessoa da equipe), pagamentos, entregas e devoluções; contas; relatórios.                      |
| VENDEDOR   | Cadastra clientes e acompanha só as próprias vendas (listas, Início, ficha); a venda é registrada pelo gerente ou financeiro. |
| ENTREGADOR | Lista de Entregas por bairro; avisa a entrega pelo WhatsApp, e o gerente ou o financeiro confirma.                            |
| ADM        | O mesmo que o GERENTE (26/11/2026). Só um ADM vê e atribui o perfil ADM; para os demais, ele não aparece na tela de Usuários. |

A matriz fica em `src/domain/permissoes.ts` e espelha as regras da API ([contrato](../docs/CONTRATO_API.md), decisões de 21/11/2026). Quem garante a permissão é a API (inclusive "o vendedor vê só as próprias vendas"); a tela só evita mostrar o que o perfil não pode usar.

### CPF e celular

São gravados só com os dígitos e mostrados com pontuação (`src/domain/documentos.ts` e `presentation/lib/mascaras.ts`). Os campos aplicam a máscara enquanto se digita e recusam CPF com dígito verificador errado.
O CPF de outro cliente e o mesmo nome com o mesmo celular bloqueiam o cadastro (a tela avisa antes de salvar, via `GET /cliente/duplicidades`, e leva ao cadastro existente). O celular de outro cliente só pede confirmação: famílias diferentes podem usar o mesmo número (decisão 14.1). O nome igual também só pede confirmação.

### Histórico de estoque

No "⋯" de cada cesta. GERENTE e ADM veem Editar, Histórico de estoque e Excluir; o FINANCEIRO vê só o Histórico de estoque (decisão 14.4, `cestas:historico` em `src/domain/permissoes.ts`), sem Entrada, edição ou exclusão. VENDEDOR e ENTREGADOR não veem o "⋯".

### Teste de integração real com a API

`src/infrastructure/api/integracao-real.test.ts` usa as classes reais do front (cliente HTTP, repositórios e mapeadores) contra uma API rodando. Fica pulado na bateria comum; para rodar, **sempre num banco de teste**, com um usuário GERENTE ou ADM:

```bash
API_REAL_URL=http://localhost:8087/cesta-basica API_REAL_USUARIO=<usuário> API_REAL_SENHA=<senha> \
  pnpm exec vitest run src/infrastructure/api/integracao-real.test.ts
```

Os registros criados levam um sufixo aleatório e são excluídos no final. A despesa recorrente criada é encerrada com os lançamentos futuros cancelados (contas de recorrência não são excluídas, por regra da API).

Em desenvolvimento, use a porta padrão do Vite (5173): a API só aceita as origens de `CORS_ALLOWED_ORIGINS` (padrão: 5173, 5500 e 4200) e recusa as outras com 403.

### Conexão instável

`src/infrastructure/http/monitor-conexao.ts` acompanha a conexão: diferencia **sem internet** (o aparelho está offline) de **o sistema não está respondendo** (internet ok, API fora ou 502/503/504), confere a volta na sonda `/actuator/health/readiness` com espera progressiva (2 s, 4 s… até 30 s, com variação, no máximo 8 tentativas) e mostra **Tentar agora** na faixa (`aviso-conexao.tsx`). Quando volta, recarrega as consultas da tela. Consultas (GET) se repetem até 2 vezes respeitando `Retry-After`; **gravações nunca se repetem sozinhas**: a pessoa toca de novo e a mesma `Idempotency-Key` (`presentation/lib/chave-envio.ts`) garante que a venda, o pagamento, o cliente, a conta ou a entrada de estoque não seja gravada duas vezes.

## Design

A estética vem das referências do Pinterest do projeto (pasta "feirasWEB") e está documentada em três lugares:

- [`../DESIGN.md`](../DESIGN.md): o design system (cores, tipografia, componentes e regras). **Leia antes de criar uma tela.**
- **Guia visual** em [`http://localhost:5173/guia-visual`](http://localhost:5173/guia-visual), só em desenvolvimento: todos os componentes renderizados de verdade (paleta, dinheiro, o carnê, status, botões, campos). Não entra no build de produção.
- [`../PRODUCT.md`](../PRODUCT.md): para quem é o sistema e como ele é usado (no celular, por gente com pouca familiaridade digital).

Resumo das regras que mais pesam:

- **Celular primeiro.** Alvos de toque de 44px, texto de campo em 16px, listas viram cartões no celular e tabela no computador.
- **Uma cor de ação** (azul aço `acao`). Verde, âmbar e vermelho só para status (dinheiro, entrega, cliente), sempre com ícone e palavra.
- **Ícone nunca sozinho.** Todo botão tem palavra.
- **Dinheiro** com o componente `Dinheiro` (inteiro forte, R$ e centavos menores, números tabulares). Valor recebido e o que falta: componente `BarraRecebimento`, o carnê.
- Use só os tokens de `presentation/estilos/global.css` (`bg-chao`, `text-suave`, `bg-acao`...), nunca cores soltas.

## Arquitetura

```
src/
├── domain/          Regras do negócio: entidades, enums, paginação, matriz de permissões.
│                    TypeScript puro: não conhece React, HTTP nem a API.
├── application/     Casos de uso (Entrar, ListarClientes, SalvarCliente...), as PORTAS
│                    (interfaces de repositório e de sessão) e os erros de aplicação.
├── infrastructure/  Implementações das portas: cliente HTTP, DTOs e mapeadores da API,
│                    repositórios e o sessionStorage.
├── presentation/    React: telas, componentes, rotas, formulários, TanStack Query.
│                    Fala só com os casos de uso, por injeção de dependência.
├── main/            Raiz de composição: lê a configuração, liga as implementações aos
│                    casos de uso e sobe a aplicação. Único lugar que conhece tudo.
└── testes/          Configuração e utilitários de teste.
```

**Regra de dependência:** as setas só apontam para dentro.

```
presentation ─┐
              ├──► application ──► domain
infrastructure┘
main ──► (todas)
```

A regra **é verificada pelo lint** (`eslint.config.js`): se a apresentação importar a infraestrutura, ou o domínio importar React, `pnpm lint` falha com a mensagem "Regra de dependência: ...".

Na prática:

- **A interface não conhece a API.** As telas usam `Cliente.nome` e `cliente.endereco.uf`. Quem sabe que a API chama isso de `nomeCliente` e `uf` são os DTOs e mapeadores em `infrastructure/api`. Até os erros de validação da API chegam às telas com os nomes do domínio.
- **Erros têm significado, não código HTTP.** O `ClienteHttp` converte cada resposta em `ErroValidacao` (com os campos), `ErroRegraNegocio`, `ErroConflito`, `ErroAcessoNegado`... As telas reagem ao tipo do erro.
- **Datas sem armadilha.** A API usa data e hora locais sem fuso. Toda leitura e escrita passa por `infrastructure/api/mapeadores/datas.ts`. Nunca use `toISOString()` para enviar dados.
- **Testável sem rede.** Os casos de uso recebem as portas no construtor, e as telas recebem os casos de uso por contexto. Nos testes, basta passar versões falsas (`src/testes/renderizar.tsx`).

## Como adicionar uma tela (ex.: Cestas)

Use **Clientes** como modelo; é a fatia completa.

1. **domain**: a entidade já existe em `domain/entidades/cesta-basica.ts`.
2. **application**: crie a porta `portas/repositorio-cestas.ts` e os casos de uso em `casos-de-uso/cestas/`.
3. **infrastructure**: DTO em `api/dtos.ts`, mapeador em `api/mapeadores/`, e `api/repositorio-cestas-api.ts` implementando a porta.
4. **main**: ligue o repositório aos casos de uso em `container.ts`.
5. **presentation**: adicione os casos de uso em `contexto/casos-de-uso.ts`, crie `funcionalidades/cestas/` (consultas, página, formulário) e troque a rota em `app/rotas.tsx`.
6. Escreva os testes de cada camada e rode `pnpm verificar`.

## Stack

| Para                            | Biblioteca                                                                               |
| ------------------------------- | ---------------------------------------------------------------------------------------- |
| Rotas                           | React Router 8                                                                           |
| Dados da API (cache, paginação) | TanStack Query 5                                                                         |
| Tabelas                         | TanStack Table 9 (paginação e ordenação feitas pela API)                                 |
| Formulários e validação         | React Hook Form + Zod 4                                                                  |
| Estilo                          | Tailwind CSS 4, componentes próprios no estilo shadcn/ui (`presentation/componentes/ui`) |
| Ícones / avisos                 | lucide-react / sonner                                                                    |
| Testes                          | Vitest + Testing Library                                                                 |
