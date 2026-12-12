import type { Pagina } from '../paginacao'
import type { OperacaoAuditoria, ResultadoAuditoria } from './enumeracoes'

/** Uma linha do histórico de operações (sem o estado do registro, que vem só no detalhe). */
export interface ResumoAuditoria {
  id: string
  dataHora: Date
  usuarioLogin?: string
  operacao: OperacaoAuditoria
  entidade: string
  registroId?: string
  resultado: ResultadoAuditoria
  /** Há estado gravado (antes/depois) para mostrar no detalhe. */
  temDetalhes: boolean
  /** Há antes e depois: algo mudou (e não só foi gravado ou apagado). */
  alteracao: boolean
}

/** O registro completo, pedido ao abrir o detalhe. {@code antes}/{@code depois}: estado do registro afetado. */
export interface DetalheAuditoria extends Omit<ResumoAuditoria, 'temDetalhes' | 'alteracao'> {
  antes?: Record<string, unknown>
  depois?: Record<string, unknown>
}

/** A contagem da API para em 10.000: com {@code totalLimitado}, há mais registros do que o total diz. */
export interface PaginaAuditoria extends Pagina<ResumoAuditoria> {
  totalLimitado: boolean
}
