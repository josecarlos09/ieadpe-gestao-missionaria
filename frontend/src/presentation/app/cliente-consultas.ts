import { QueryCache, QueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { ErroAcessoNegado, ErroIndisponivel, ErroTempoEsgotado } from '@/application/erros'

/** Cache e regras de nova tentativa das consultas à API. */
export function criarClienteConsultas(): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({
      onError: (erro) => {
        if (erro instanceof ErroAcessoNegado) toast.error(erro.message)
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        // Só vale tentar de novo quando a API está fora; erro de regra ou permissão não muda sozinho.
        // Tempo esgotado também não: cada tentativa já esperou 20 s, e a tela oferece "Tentar de novo".
        // Só consultas (GET) se repetem; gravações nunca (mutations.retry = false).
        retry: (tentativas, erro) =>
          erro instanceof ErroIndisponivel &&
          !(erro instanceof ErroTempoEsgotado) &&
          tentativas < 2,
        // Espera progressiva (1 s, 2 s…) ou a que a API pediu no Retry-After (26/11/2026).
        retryDelay: (tentativa, erro) =>
          (erro instanceof ErroIndisponivel && erro.tentarAposMs) ||
          Math.min(1000 * 2 ** tentativa, 8000),
      },
      mutations: {
        retry: false,
        // Sem internet, salvar falha na hora com "Sem internet… nada foi salvo", em vez de ficar
        // "Registrando…" até o sinal voltar: a pessoa podia fechar o app achando que gravou.
        networkMode: 'always',
      },
    },
  })
}
