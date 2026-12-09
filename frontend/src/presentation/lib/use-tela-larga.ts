import { useSyncExternalStore } from 'react'

/** Do `lg` (1024px) em diante: computador e notebook. */
const COMPUTADOR = '(min-width: 64rem)'

function assinar(avisar: () => void): () => void {
  const lista = window.matchMedia?.(COMPUTADOR)
  lista?.addEventListener('change', avisar)
  return () => lista?.removeEventListener('change', avisar)
}

/**
 * Se a tela é de computador (1024px ou mais). Para telas que trocam de forma entre o celular e
 * o computador (ex.: os canhotos de entrega viram tabela no computador). Sem `matchMedia`
 * (testes, navegador muito antigo), vale o celular, que é a forma operacional completa.
 */
export function useTelaLarga(): boolean {
  return useSyncExternalStore(
    assinar,
    () => window.matchMedia?.(COMPUTADOR).matches ?? false,
    () => false,
  )
}
