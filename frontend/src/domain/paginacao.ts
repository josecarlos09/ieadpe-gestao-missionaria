export type DirecaoOrdenacao = 'asc' | 'desc'

/** O que pedir: qual página, de que tamanho e em que ordem. Páginas começam em 0. */
export interface Paginacao<Campo extends string = string> {
  pagina: number
  tamanho: number
  ordenarPor?: Campo
  direcao?: DirecaoOrdenacao
}

/** O que volta: os itens da página e os totais. */
export interface Pagina<T> {
  itens: T[]
  numero: number
  tamanho: number
  totalItens: number
  totalPaginas: number
}

export const TAMANHO_PAGINA_PADRAO = 10
/** Limite da API (spring.data.web.pageable.max-page-size = PAGINACAO_MAX_ITENS, padrão 20). */
export const TAMANHO_PAGINA_MAXIMO = 20
