/**
 * Enumerações do domínio, espelhando os enums da API (mesmos valores, mesma grafia).
 */

/** Perfis de acesso. Os três primeiros são administrativos e têm o mesmo acesso. */
export const PERFIS_USUARIO = ['ADMIN', 'PASTOR', 'COORDENACAO', 'AGENTE'] as const
export type PerfilUsuario = (typeof PERFIS_USUARIO)[number]

export const PERFIS_ADMINISTRATIVOS = ['ADMIN', 'PASTOR', 'COORDENACAO'] as const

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
  'AREA_CRIADA',
  'AREA_ALTERADA',
  'CONGREGACAO_CRIADA',
  'CONGREGACAO_ALTERADA',
  'AGENTE_CRIADO',
  'AGENTE_ALTERADO',
  'AGENTE_INATIVADO',
  'AGENTE_REATIVADO',
  'AGENTE_EXCLUIDO',
  'AGENTE_ACESSO_CRIADO',
  'TALAO_CRIADO',
  'TALAO_ALTERADO',
  'TALAO_INATIVADO',
  'TALAO_REATIVADO',
  'TALAO_EXCLUIDO',
  'TALAO_ASSOCIADO',
  'TALAO_TRANSFERIDO',
  'TALAO_DEVOLVIDO',
  'TALAO_FINALIZADO',
  'TALAO_REABERTO',
  'PRESTACAO_REGISTRADA',
  // Só em registros antigos da auditoria (somente leitura): o estorno deixou de existir em 11/12/2026.
  'PRESTACAO_ESTORNADA',
  'PRESTACAO_EXCLUIDA',
  'RELATORIO_GERADO',
  'EMAIL_ENVIADO',
  'EMAIL_FALHOU',
  'SENHA_RECUPERACAO_SOLICITADA',
  'SENHA_RECUPERADA',
  'IMPORTACAO_ENVIADA',
  'IMPORTACAO_CONCLUIDA',
  'IMPORTACAO_DESCARTADA',
] as const
export type OperacaoAuditoria = (typeof OPERACOES_AUDITORIA)[number]

export const RESULTADOS_AUDITORIA = ['SUCESSO', 'FALHA'] as const
export type ResultadoAuditoria = (typeof RESULTADOS_AUDITORIA)[number]
