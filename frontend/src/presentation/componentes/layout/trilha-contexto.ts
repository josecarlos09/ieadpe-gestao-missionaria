import { createContext, useContext, useEffect } from 'react'

/** O nome que a tela de detalhe põe no fim da trilha (ver Trilha, em trilha.tsx). */
export const ContextoDefinirNome = createContext<(nome: string | undefined) => void>(() => {})
export const ContextoNome = createContext<string | undefined>(undefined)

/** A tela de detalhe diz o nome do que mostra; ao sair, a trilha volta ao título. */
export function useNomeNaTrilha(nome: string | undefined) {
  const definir = useContext(ContextoDefinirNome)
  useEffect(() => {
    definir(nome)
    return () => definir(undefined)
  }, [definir, nome])
}
