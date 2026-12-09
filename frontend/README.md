# Frontend — Sistema de Missões IEADPE Caruaru

SPA em React 19 + TypeScript + Vite 8, com a mesma organização do projeto de referência:

| Pasta                | Camada                                                          |
| -------------------- | --------------------------------------------------------------- |
| `src/domain`         | entidades, enumerações e permissões (sem React, sem HTTP)       |
| `src/application`    | casos de uso e portas (interfaces dos repositórios e da sessão) |
| `src/infrastructure` | cliente HTTP, repositórios da API, armazenamento da sessão      |
| `src/presentation`   | telas, componentes, contexto, estilos                           |
| `src/main`           | composição (liga tudo)                                          |

O lint impede dependências erradas entre camadas (por exemplo, `presentation` importando `infrastructure`).

## Comandos

```bash
pnpm install
pnpm dev          # http://localhost:5173, proxy /missoes → http://localhost:8088
pnpm verificar    # typecheck + lint + testes
pnpm build        # produção (dist/)
```

`VITE_API_URL` (padrão `/missoes`) define o caminho da API.

## Identidade visual

Paleta derivada do impresso do talão "Minha contribuição missionária" (azul royal profundo e azul céu de acento),
tipografia Sora (títulos) e Inter (texto). Contraste WCAG AA verificado por teste (`estilos/contraste.test.ts`).
Logotipos oficiais só entram com arquivos autorizados pela coordenação; até lá, a marca é textual.

## Segurança

O frontend só esconde o que o backend já nega. A sessão fica no `sessionStorage` (some ao fechar a aba); qualquer
401 encerra a sessão e o login avisa que ela terminou.
