import { useState } from 'react'

import type { DirecaoOrdenacao, Paginacao } from '@/domain/paginacao'

/**
 * Página, tamanho e ordem de uma lista. Mudou o filtro, a lista volta para a primeira página
 * sozinha (a página 3 de uma busca não existe na busca seguinte).
 */
export function usePaginacao<Campo extends string>(inicial: Paginacao<Campo>, filtros: unknown) {
  const chave = JSON.stringify(filtros)
  const [estado, setEstado] = useState({ ...inicial, chave })
  const { chave: chaveGuardada, ...guardada } = estado
  const paginacao: Paginacao<Campo> =
    chaveGuardada === chave ? guardada : { ...guardada, pagina: 0 }

  const atualizar = (mudanca: Partial<Paginacao<Campo>>) =>
    setEstado({ ...paginacao, ...mudanca, chave })

  return {
    paginacao,
    irParaPagina: (pagina: number) => atualizar({ pagina }),
    mudarTamanho: (tamanho: number) => atualizar({ tamanho, pagina: 0 }),
    /** Clique no cabeçalho: o mesmo campo inverte; outro começa por `direcaoInicial`. */
    ordenar: (campo: Campo, direcaoInicial?: DirecaoOrdenacao) =>
      atualizar(alternarOrdenacao(paginacao, campo, direcaoInicial)),
  }
}

/** Clicou no cabeçalho: o mesmo campo inverte a direção; outro campo começa pela direção dele. */
export function alternarOrdenacao<Campo extends string>(
  atual: { ordenarPor?: Campo; direcao?: DirecaoOrdenacao },
  campo: Campo,
  direcaoInicial: DirecaoOrdenacao = 'asc',
): { ordenarPor: Campo; direcao: DirecaoOrdenacao; pagina: number } {
  if (atual.ordenarPor === campo) {
    return { ordenarPor: campo, direcao: atual.direcao === 'asc' ? 'desc' : 'asc', pagina: 0 }
  }
  return { ordenarPor: campo, direcao: direcaoInicial, pagina: 0 }
}
