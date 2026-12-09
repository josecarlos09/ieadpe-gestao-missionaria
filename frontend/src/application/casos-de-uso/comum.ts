import type { Paginacao } from '@/domain/paginacao'
import { TAMANHO_PAGINA_MAXIMO } from '@/domain/paginacao'

/** Filtro em branco não deve virar "?nome=" na consulta. */
export function semCamposVazios<T extends object>(filtros: T): T {
  return Object.fromEntries(
    Object.entries(filtros)
      .map(([campo, valor]) => [campo, typeof valor === 'string' ? valor.trim() : valor])
      .filter(([, valor]) => valor !== undefined && valor !== ''),
  ) as T
}

/** Página nunca negativa e tamanho dentro do limite da API. */
export function dentroDosLimites<Campo extends string>(
  paginacao: Paginacao<Campo>,
): Paginacao<Campo> {
  return {
    ...paginacao,
    pagina: Math.max(0, paginacao.pagina),
    tamanho: Math.min(Math.max(1, paginacao.tamanho), TAMANHO_PAGINA_MAXIMO),
  }
}
