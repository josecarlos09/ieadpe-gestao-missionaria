import { useState } from 'react'

/** Como a lista aparece no computador: cartões agrupados ("lista") ou a tabela de colunas. */
export type ModoLista = 'lista' | 'tabela'

const chave = (tela: string) => `missoes:modo-lista:${tela}`

/**
 * A escolha "Lista / Tabela" de cada tela, lembrada no aparelho. No computador começa na TABELA
 * (padrão de ERP, 27/11/2026); quem preferir os cartões escolhe "Lista". No celular só existe a lista.
 */
export function useModoLista(tela: string): [ModoLista, (modo: ModoLista) => void] {
  const [modo, setModo] = useState<ModoLista>(() => {
    try {
      return localStorage.getItem(chave(tela)) === 'lista' ? 'lista' : 'tabela'
    } catch {
      return 'tabela'
    }
  })
  function escolher(novo: ModoLista) {
    setModo(novo)
    try {
      localStorage.setItem(chave(tela), novo)
    } catch {
      // Sem armazenamento: vale só até recarregar.
    }
  }
  return [modo, escolher]
}
