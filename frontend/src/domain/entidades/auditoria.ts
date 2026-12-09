import type { OperacaoAuditoria, ResultadoAuditoria } from './enumeracoes'

/** Registro da trilha de auditoria. {@code antes}/{@code depois}: estado do registro afetado. */
export interface RegistroAuditoria {
  id: string
  dataHora: Date
  usuarioLogin?: string
  operacao: OperacaoAuditoria
  entidade: string
  registroId?: string
  antes?: Record<string, unknown>
  depois?: Record<string, unknown>
  resultado: ResultadoAuditoria
  ip?: string
}
