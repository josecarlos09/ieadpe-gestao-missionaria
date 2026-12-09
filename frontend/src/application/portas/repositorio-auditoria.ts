import type { RegistroAuditoria } from '@/domain/entidades/auditoria'
import type { OperacaoAuditoria } from '@/domain/entidades/enumeracoes'
import type { Pagina, Paginacao } from '@/domain/paginacao'

export interface FiltrosAuditoria {
  usuarioLogin?: string
  operacao?: OperacaoAuditoria
  entidade?: string
  registroId?: string
  /** Datas inclusivas, no fuso da aplicação (AAAA-MM-DD). */
  desde?: string
  ate?: string
}

export interface RepositorioAuditoria {
  listar(
    filtros: FiltrosAuditoria,
    paginacao: Paginacao<'dataHora'>,
  ): Promise<Pagina<RegistroAuditoria>>
}
