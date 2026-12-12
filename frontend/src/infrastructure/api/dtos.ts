/**
 * Formato dos dados como a API os envia e recebe (docs/CONTRATO_API.md).
 * Ficam isolados aqui: se a API mudar, só os DTOs e os mapeadores mudam.
 */
import type {
  OperacaoAuditoria,
  PerfilUsuario,
  ResultadoAuditoria,
  StatusUsuario,
} from '@/domain/entidades/enumeracoes'

/** LocalDateTime da API: "2026-11-17T22:09:10" (horário local, sem fuso). */
export type DataHoraApi = string
/** LocalDate da API: "2026-11-17". */
export type DataApi = string
/** OffsetDateTime da API: "2026-11-17T22:09:10-03:00". */
export type DataHoraComFusoApi = string

export interface PaginaDto<T> {
  content: T[]
  page: { size: number; number: number; totalElements: number; totalPages: number }
}

export interface UsuarioDto {
  id: string
  login: string
  nome: string
  email?: string
  perfil: PerfilUsuario
  status: StatusUsuario
  criadoEm: DataHoraApi
  atualizadoEm: DataHoraApi
  versao: number
}

/** POST /usuarios e PUT /usuarios/{id} (no PUT a senha é ignorada). */
export interface UsuarioEntradaDto {
  login: string
  nome: string
  email?: string
  perfil: PerfilUsuario
  senha?: string
}

export interface LoginRespostaDto {
  token: string
  tipo: string
  expiraEmSegundos: number
  usuario: UsuarioDto
}

export interface AuditoriaResumoDto {
  id: string
  dataHora: DataHoraComFusoApi
  usuarioLogin?: string | null
  operacao: OperacaoAuditoria
  entidade: string
  registroId?: string | null
  resultado: ResultadoAuditoria
  temDetalhes: boolean
  alteracao: boolean
}

export interface AuditoriaDetalheDto extends Omit<AuditoriaResumoDto, 'temDetalhes' | 'alteracao'> {
  /** JSON do estado do registro (campos de credencial já mascarados pela API). */
  antes?: string | null
  depois?: string | null
}

export interface PaginaAuditoriaDto extends PaginaDto<AuditoriaResumoDto> {
  totalLimitado: boolean
}
