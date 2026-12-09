import type { QueryClient } from '@tanstack/react-query'

import type { Pagina } from '@/domain/paginacao'

/**
 * Depois de gravar, as listas já carregadas mudam na hora (o selo vira "Recebida", o item
 * excluído some) e a confirmação da API chega em segundo plano. A folha fecha assim que o
 * servidor responde à gravação, sem esperar a lista recarregar: na rua, isso é metade da espera.
 */
export function aposGravar<T extends { id: string }>(
  clienteConsultas: QueryClient,
  raiz: readonly string[],
  item: T | undefined,
): void {
  if (item) {
    clienteConsultas.setQueryData([...raiz, 'detalhe', item.id], item)
    clienteConsultas.setQueriesData<Pagina<T>>({ queryKey: [...raiz, 'lista'] }, (pagina) =>
      pagina
        ? {
            ...pagina,
            itens: pagina.itens.map((atual) => (atual.id === item.id ? item : atual)),
          }
        : pagina,
    )
  }
  void clienteConsultas.invalidateQueries({ queryKey: [...raiz] })
}

export function aposExcluir(
  clienteConsultas: QueryClient,
  raiz: readonly string[],
  id: string,
): void {
  clienteConsultas.removeQueries({ queryKey: [...raiz, 'detalhe', id] })
  clienteConsultas.setQueriesData<Pagina<{ id: string }>>(
    { queryKey: [...raiz, 'lista'] },
    (pagina) => {
      if (!pagina) return pagina
      const itens = pagina.itens.filter((atual) => atual.id !== id)
      const tirados = pagina.itens.length - itens.length
      return { ...pagina, itens, totalItens: Math.max(0, pagina.totalItens - tirados) }
    },
  )
  void clienteConsultas.invalidateQueries({ queryKey: [...raiz] })
}
