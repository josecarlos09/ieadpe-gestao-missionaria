import type { Pagina, Paginacao } from '@/domain/paginacao'

import type { PaginaDto } from '../dtos'

export function lerPagina<Dto, Entidade>(
  dto: PaginaDto<Dto>,
  converter: (item: Dto) => Entidade,
): Pagina<Entidade> {
  return {
    itens: dto.content.map(converter),
    numero: dto.page.number,
    tamanho: dto.page.size,
    totalItens: dto.page.totalElements,
    totalPaginas: dto.page.totalPages,
  }
}

/**
 * Converte a paginação do domínio nos parâmetros page/size/sort da API.
 * `camposApi` traduz o nome do campo do domínio para o da API (ex.: registradoEm -> dataRegistro).
 */
export function escreverPaginacao<Campo extends string>(
  paginacao: Paginacao<Campo>,
  camposApi: Record<Campo, string>,
): Record<string, string | number> {
  const parametros: Record<string, string | number> = {
    page: paginacao.pagina,
    size: paginacao.tamanho,
  }
  if (paginacao.ordenarPor) {
    parametros.sort = `${camposApi[paginacao.ordenarPor]},${paginacao.direcao ?? 'asc'}`
  }
  return parametros
}
