import {
  OPERACOES_AUDITORIA,
  PERFIS_USUARIO,
  RESULTADOS_AUDITORIA,
  STATUS_USUARIO,
} from '@/domain/entidades/enumeracoes'

/**
 * Catálogo central dos enums da API (pacote Api.Missoes.enums), para a interface.
 *
 * Regra: a chave é o valor técnico, enviado e recebido pela API sem tradução. O `rotulo` é o texto de leitura e a
 * `descricao` explica o que ele significa no departamento. Nenhuma tela define rótulos próprios: todas leem daqui.
 */
interface ItemEnum {
  rotulo: string
  descricao: string
}

function catalogo<T extends string>(
  valores: readonly T[],
  itens: Record<T, ItemEnum>,
): { valores: readonly T[]; itens: Record<T, ItemEnum> } {
  return { valores, itens }
}

export const ENUMS = {
  perfil: catalogo(PERFIS_USUARIO, {
    ADMIN: {
      rotulo: 'Administrador',
      descricao: 'Acesso completo, inclusive usuários e permissões.',
    },
    PASTOR: {
      rotulo: 'Pastor',
      descricao: 'Acesso completo às funções administrativas e aos relatórios.',
    },
    COORDENACAO: {
      rotulo: 'Coordenação',
      descricao: 'Gestão operacional: agentes, talões, prestações de contas e relatórios.',
    },
    FINANCEIRO: {
      rotulo: 'Financeiro',
      descricao:
        'Lançamento e conferência das prestações de contas, com acesso administrativo completo.',
    },
    AGENTE: {
      rotulo: 'Agente missionário',
      descricao: 'Consulta somente os próprios dados, talões e prestações de contas.',
    },
  }),
  statusUsuario: catalogo(STATUS_USUARIO, {
    ATIVO: { rotulo: 'Ativo', descricao: 'Entra no sistema normalmente.' },
    INATIVO: {
      rotulo: 'Inativo',
      descricao: 'Não entra mais no sistema; o histórico dele continua preservado.',
    },
  }),
  operacaoAuditoria: catalogo(OPERACOES_AUDITORIA, {
    LOGIN: { rotulo: 'Entrada no sistema', descricao: 'Login realizado com sucesso.' },
    LOGIN_FALHA: {
      rotulo: 'Entrada recusada',
      descricao: 'Tentativa de login com usuário ou senha inválidos.',
    },
    LOGOUT: { rotulo: 'Saída do sistema', descricao: 'A pessoa encerrou a própria sessão.' },
    USUARIO_CRIADO: { rotulo: 'Usuário cadastrado', descricao: 'Novo acesso ao sistema.' },
    USUARIO_ALTERADO: {
      rotulo: 'Usuário alterado',
      descricao: 'Dados ou perfil de acesso alterados.',
    },
    USUARIO_INATIVADO: { rotulo: 'Usuário inativado', descricao: 'O acesso foi desativado.' },
    USUARIO_REATIVADO: { rotulo: 'Usuário reativado', descricao: 'O acesso foi reativado.' },
    SENHA_ALTERADA: { rotulo: 'Senha trocada', descricao: 'A pessoa trocou a própria senha.' },
    SENHA_REDEFINIDA: {
      rotulo: 'Senha redefinida',
      descricao: 'Senha redefinida pela administração.',
    },
  }),
  resultadoAuditoria: catalogo(RESULTADOS_AUDITORIA, {
    SUCESSO: { rotulo: 'Sucesso', descricao: 'A operação foi concluída.' },
    FALHA: { rotulo: 'Falha', descricao: 'A operação foi recusada.' },
  }),
} as const

type NomeEnum = keyof typeof ENUMS

function mapa<N extends NomeEnum>(nome: N, campo: keyof ItemEnum) {
  const { valores, itens } = ENUMS[nome]
  return Object.fromEntries(
    (valores as readonly string[]).map((valor) => [
      valor,
      (itens as Record<string, ItemEnum>)[valor]?.[campo],
    ]),
  ) as Record<(typeof ENUMS)[N]['valores'][number], string>
}

/** Opções de <select> e de filtros: valor técnico + rótulo de leitura + descrição. */
export function opcoesDoEnum<N extends NomeEnum>(nome: N) {
  const { valores, itens } = ENUMS[nome]
  return (valores as readonly string[]).map((valor) => ({
    valor: valor as (typeof ENUMS)[N]['valores'][number],
    rotulo: (itens as Record<string, ItemEnum>)[valor]?.rotulo ?? valor,
    descricao: (itens as Record<string, ItemEnum>)[valor]?.descricao ?? '',
  }))
}

export const ROTULO_PERFIL = mapa('perfil', 'rotulo')
export const DESCRICAO_PERFIL = mapa('perfil', 'descricao')
export const ROTULO_STATUS_USUARIO = mapa('statusUsuario', 'rotulo')
export const DESCRICAO_STATUS_USUARIO = mapa('statusUsuario', 'descricao')
export const ROTULO_OPERACAO_AUDITORIA = mapa('operacaoAuditoria', 'rotulo')
export const DESCRICAO_OPERACAO_AUDITORIA = mapa('operacaoAuditoria', 'descricao')
export const ROTULO_RESULTADO_AUDITORIA = mapa('resultadoAuditoria', 'rotulo')
