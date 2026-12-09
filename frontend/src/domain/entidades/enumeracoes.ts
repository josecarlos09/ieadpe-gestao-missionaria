/**
 * Enumerações do domínio, espelhando os enums da API (mesmos valores, mesma grafia).
 */

/** Perfis de acesso. Os quatro primeiros são administrativos e têm o mesmo acesso. */
export const PERFIS_USUARIO = ['ADMIN', 'PASTOR', 'COORDENACAO', 'FINANCEIRO', 'AGENTE'] as const
export type PerfilUsuario = (typeof PERFIS_USUARIO)[number]

export const PERFIS_ADMINISTRATIVOS = ['ADMIN', 'PASTOR', 'COORDENACAO', 'FINANCEIRO'] as const

export const STATUS_USUARIO = ['ATIVO', 'INATIVO'] as const
export type StatusUsuario = (typeof STATUS_USUARIO)[number]

export const OPERACOES_AUDITORIA = [
  'LOGIN',
  'LOGIN_FALHA',
  'LOGOUT',
  'USUARIO_CRIADO',
  'USUARIO_ALTERADO',
  'USUARIO_INATIVADO',
  'USUARIO_REATIVADO',
  'SENHA_ALTERADA',
  'SENHA_REDEFINIDA',
] as const
export type OperacaoAuditoria = (typeof OPERACOES_AUDITORIA)[number]

export const RESULTADOS_AUDITORIA = ['SUCESSO', 'FALHA'] as const
export type ResultadoAuditoria = (typeof RESULTADOS_AUDITORIA)[number]
