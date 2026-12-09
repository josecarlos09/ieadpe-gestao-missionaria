import { useEffect, useState } from 'react'

/** Espera padrão da busca ao digitar: curta para parecer imediata, longa para não buscar a cada letra. */
export const ESPERA_BUSCA = 300

/**
 * Devolve o valor só depois que ele parou de mudar por `espera` milissegundos. Serve para a busca
 * ao digitar: a lista acompanha o que se escreve sem chamar a API a cada tecla. Texto vazio
 * passa na hora.
 */
export function useAtrasado<T>(valor: T, espera = ESPERA_BUSCA): T {
  const [atrasado, setAtrasado] = useState(valor)
  useEffect(() => {
    const relogio = window.setTimeout(() => setAtrasado(valor), espera)
    return () => window.clearTimeout(relogio)
  }, [valor, espera])
  // Apagou a busca: a lista toda volta na hora, sem esperar.
  return valor === '' ? valor : atrasado
}
