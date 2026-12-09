import { useEffect, useState } from 'react'

/**
 * Devolve `valor` só depois de `ms` sem mudanças: enquanto a pessoa digita um filtro, a API
 * não recebe uma consulta por tecla.
 */
export function useValorAtrasado<T>(valor: T, ms = 400): T {
  const [atrasado, setAtrasado] = useState(valor)
  useEffect(() => {
    const espera = setTimeout(() => setAtrasado(valor), ms)
    return () => clearTimeout(espera)
  }, [valor, ms])
  return atrasado
}
