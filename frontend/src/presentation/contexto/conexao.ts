import { createContext, useContext, useMemo, useSyncExternalStore } from 'react'

import type { EstadoConexao, FonteConexao } from '@/application/portas/conexao'

export const ContextoConexao = createContext<FonteConexao | null>(null)

/**
 * Sem o monitor da aplicação (telas isoladas nos testes), segue só o que o navegador sabe: cai com o
 * evento "offline" e volta com o "online". A aplicação de verdade usa o monitor que confere a API.
 */
class ConexaoDoNavegador implements FonteConexao {
  private atual: EstadoConexao = {
    situacao:
      typeof navigator !== 'undefined' && navigator.onLine === false ? 'sem-internet' : 'conectado',
    tentativas: 0,
    esgotou: false,
  }
  private readonly ouvintes = new Set<(estado: EstadoConexao) => void>()
  private relogio: ReturnType<typeof setTimeout> | undefined

  constructor() {
    if (typeof window === 'undefined') return
    window.addEventListener('offline', () =>
      this.mudar({
        situacao: 'sem-internet',
        tentativas: 0,
        esgotou: false,
        ultimaQueda: 'sem-internet',
      }),
    )
    window.addEventListener('online', () => {
      if (this.atual.situacao !== 'sem-internet') return
      this.mudar({ ...this.atual, situacao: 'restabelecida' })
      clearTimeout(this.relogio)
      this.relogio = setTimeout(
        () => this.mudar({ situacao: 'conectado', tentativas: 0, esgotou: false }),
        4000,
      )
    })
  }

  estado = () => this.atual
  observar = (ouvinte: (estado: EstadoConexao) => void) => {
    this.ouvintes.add(ouvinte)
    return () => {
      this.ouvintes.delete(ouvinte)
    }
  }
  tentarAgora = () => {}
  aoRestabelecer = () => () => {}

  private mudar(novo: EstadoConexao) {
    this.atual = novo
    for (const ouvinte of this.ouvintes) ouvinte(novo)
  }
}

let padrao: ConexaoDoNavegador | undefined

function fontePadrao(): FonteConexao {
  padrao ??= new ConexaoDoNavegador()
  return padrao
}

/** A situação da conexão e a ação "Tentar agora", para a faixa de aviso. */
export function useConexao(): { estado: EstadoConexao; tentarAgora: () => void } {
  const fonte = useContext(ContextoConexao) ?? fontePadrao()
  // Funções estáveis e ligadas à fonte (o monitor é uma classe: os métodos precisam do "this").
  const { assinar, ler, tentarAgora } = useMemo(
    () => ({
      assinar: (ouvinte: () => void) => fonte.observar(ouvinte),
      ler: () => fonte.estado(),
      tentarAgora: () => fonte.tentarAgora(),
    }),
    [fonte],
  )
  const estado = useSyncExternalStore(assinar, ler, ler)
  return { estado, tentarAgora }
}
