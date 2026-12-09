import { useSyncExternalStore } from 'react'

/** Abaixo do `md` (768px): o celular em pé. */
const CELULAR = '(max-width: 47.99rem)'

function assinar(avisar: () => void): () => void {
  const lista = window.matchMedia?.(CELULAR)
  lista?.addEventListener('change', avisar)
  return () => lista?.removeEventListener('change', avisar)
}

/**
 * Se a tela é de celular (largura abaixo de 768px). Para o que muda de forma, e não só de
 * tamanho, entre o celular e o computador (a tabela que vira cartões). Sem `matchMedia`
 * (testes, navegador muito antigo), vale o computador.
 */
export function useTelaPequena(): boolean {
  return useSyncExternalStore(
    assinar,
    () => window.matchMedia?.(CELULAR).matches ?? false,
    () => false,
  )
}
