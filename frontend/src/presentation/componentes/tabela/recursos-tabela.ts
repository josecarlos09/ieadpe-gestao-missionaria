import { createColumnHelper, type RowData, tableFeatures } from '@tanstack/react-table'

/**
 * Recursos do TanStack Table v9 usados nas tabelas. Hoje nenhum: ordenação e paginação
 * são feitas pela API, e a tabela só desenha as linhas da página atual.
 */
export const recursosTabela = tableFeatures({})
export type RecursosTabela = typeof recursosTabela

export function criarColunas<T extends RowData>() {
  return createColumnHelper<RecursosTabela, T>()
}
