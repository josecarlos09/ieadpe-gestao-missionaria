import type { DetalheAuditoria, PaginaAuditoria } from '@/domain/entidades/auditoria'
import type { OperacaoAuditoria, ResultadoAuditoria } from '@/domain/entidades/enumeracoes'
import type { Paginacao } from '@/domain/paginacao'

export interface FiltrosAuditoria {
  /** Logins que começam com o texto (sem diferença de maiúsculas). */
  usuarioLogin?: string
  operacao?: OperacaoAuditoria
  resultado?: ResultadoAuditoria
  entidade?: string
  registroId?: string
  /** Datas inclusivas, no fuso da aplicação (AAAA-MM-DD). */
  desde?: string
  ate?: string
}

export interface RepositorioAuditoria {
  listar(filtros: FiltrosAuditoria, paginacao: Paginacao<'dataHora'>): Promise<PaginaAuditoria>
  detalhar(id: string): Promise<DetalheAuditoria>
}
