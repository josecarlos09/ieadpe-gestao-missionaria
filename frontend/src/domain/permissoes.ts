import { PERFIS_ADMINISTRATIVOS, PERFIS_USUARIO, type PerfilUsuario } from './entidades/enumeracoes'

/**
 * O que cada perfil pode fazer na interface. Espelha a matriz do backend (docs/MATRIZ-PERMISSOES.md), que é quem
 * de fato autoriza: aqui só se decide o que mostrar.
 */
export const ACOES = [
  'painel:ver',
  'usuarios:gerenciar',
  'auditoria:ver',
  'meus-dados:ver',
  'conta:gerenciar',
  'cadastros:gerenciar',
  'agentes:gerenciar',
  'taloes:gerenciar',
  'prestacoes:gerenciar',
  'relatorios:gerar',
  'emails:enviar',
  'importacoes:gerenciar',
] as const
export type Acao = (typeof ACOES)[number]

const MATRIZ: Readonly<Record<Acao, readonly PerfilUsuario[]>> = {
  'painel:ver': PERFIS_ADMINISTRATIVOS,
  'usuarios:gerenciar': PERFIS_ADMINISTRATIVOS,
  'auditoria:ver': PERFIS_ADMINISTRATIVOS,
  'meus-dados:ver': ['AGENTE'],
  'conta:gerenciar': PERFIS_USUARIO,
  'cadastros:gerenciar': PERFIS_ADMINISTRATIVOS,
  'agentes:gerenciar': PERFIS_ADMINISTRATIVOS,
  'taloes:gerenciar': PERFIS_ADMINISTRATIVOS,
  'prestacoes:gerenciar': PERFIS_ADMINISTRATIVOS,
  'relatorios:gerar': PERFIS_ADMINISTRATIVOS,
  'emails:enviar': PERFIS_ADMINISTRATIVOS,
  'importacoes:gerenciar': PERFIS_ADMINISTRATIVOS,
}

export function podeExecutar(perfil: PerfilUsuario, acao: Acao): boolean {
  return MATRIZ[acao].includes(perfil)
}

export function administrativo(perfil: PerfilUsuario): boolean {
  return (PERFIS_ADMINISTRATIVOS as readonly string[]).includes(perfil)
}
