import { MOTIVOS_FIM, SITUACOES_AGENTE, SITUACOES_TALAO } from '@/domain/entidades/gestao'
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
    AREA_CRIADA: { rotulo: 'Área cadastrada', descricao: 'Nova área do departamento.' },
    AREA_ALTERADA: { rotulo: 'Área alterada', descricao: 'Nome ou situação da área alterados.' },
    CONGREGACAO_CRIADA: { rotulo: 'Congregação cadastrada', descricao: 'Nova congregação.' },
    CONGREGACAO_ALTERADA: {
      rotulo: 'Congregação alterada',
      descricao: 'Nome ou situação da congregação alterados.',
    },
    AGENTE_CRIADO: { rotulo: 'Agente cadastrado', descricao: 'Novo agente missionário.' },
    AGENTE_ALTERADO: { rotulo: 'Agente alterado', descricao: 'Dados do agente alterados.' },
    AGENTE_INATIVADO: { rotulo: 'Agente inativado', descricao: 'O agente foi inativado.' },
    AGENTE_REATIVADO: { rotulo: 'Agente reativado', descricao: 'O agente foi reativado.' },
    AGENTE_EXCLUIDO: { rotulo: 'Agente excluído', descricao: 'Cadastro sem histórico excluído.' },
    AGENTE_ACESSO_CRIADO: {
      rotulo: 'Acesso do agente criado',
      descricao: 'O agente ganhou login no sistema.',
    },
    TALAO_CRIADO: { rotulo: 'Talão cadastrado', descricao: 'Novo talão no estoque.' },
    TALAO_ALTERADO: {
      rotulo: 'Talão alterado',
      descricao: 'Número, valor ou observações alterados.',
    },
    TALAO_INATIVADO: { rotulo: 'Talão inativado', descricao: 'O talão saiu de uso.' },
    TALAO_REATIVADO: { rotulo: 'Talão reativado', descricao: 'O talão voltou ao estoque.' },
    TALAO_EXCLUIDO: { rotulo: 'Talão excluído', descricao: 'Talão nunca entregue excluído.' },
    TALAO_ASSOCIADO: { rotulo: 'Talão entregue', descricao: 'O talão foi entregue a um agente.' },
    TALAO_TRANSFERIDO: {
      rotulo: 'Talão transferido',
      descricao: 'O talão passou de um agente para outro.',
    },
    TALAO_DEVOLVIDO: { rotulo: 'Talão devolvido', descricao: 'O agente devolveu o talão.' },
    TALAO_FINALIZADO: { rotulo: 'Talão finalizado', descricao: 'O talão chegou ao fim.' },
    TALAO_REABERTO: {
      rotulo: 'Talão reaberto',
      descricao: 'A exclusão da prestação que o finalizou devolveu o talão ao agente.',
    },
    PRESTACAO_REGISTRADA: {
      rotulo: 'Prestação registrada',
      descricao: 'Prestação de contas recebida.',
    },
    PRESTACAO_EXCLUIDA: {
      rotulo: 'Prestação excluída',
      descricao: 'Prestação de contas lançada errada, excluída para ser lançada de novo.',
    },
    PRESTACAO_ESTORNADA: {
      rotulo: 'Prestação estornada (registro antigo)',
      descricao: 'Registro de antes de o estorno deixar de existir.',
    },
    RELATORIO_GERADO: {
      rotulo: 'Relatório gerado',
      descricao: 'Relatório baixado em PDF ou Excel.',
    },
    EMAIL_ENVIADO: {
      rotulo: 'Relatório enviado por e-mail',
      descricao: 'O servidor de e-mail aceitou o envio.',
    },
    EMAIL_FALHOU: {
      rotulo: 'Envio de e-mail falhou',
      descricao: 'O relatório não saiu; pode ser reenviado.',
    },
    SENHA_RECUPERACAO_SOLICITADA: {
      rotulo: 'Recuperação de senha pedida',
      descricao: 'Link de nova senha enviado por e-mail.',
    },
    SENHA_RECUPERADA: {
      rotulo: 'Senha recuperada',
      descricao: 'Nova senha criada pelo link do e-mail.',
    },
    IMPORTACAO_ENVIADA: {
      rotulo: 'Planilha enviada',
      descricao: 'Planilha recebida para conferência.',
    },
    IMPORTACAO_CONCLUIDA: {
      rotulo: 'Importação concluída',
      descricao: 'Linhas válidas da planilha gravadas.',
    },
    IMPORTACAO_DESCARTADA: {
      rotulo: 'Importação descartada',
      descricao: 'Planilha descartada sem gravar nada.',
    },
  }),
  situacaoAgente: catalogo(SITUACOES_AGENTE, {
    ATIVO: { rotulo: 'Ativo', descricao: 'Pode receber talões.' },
    INATIVO: {
      rotulo: 'Inativo',
      descricao: 'Não recebe talões; o histórico continua preservado.',
    },
  }),
  situacaoTalao: catalogo(SITUACOES_TALAO, {
    DISPONIVEL: { rotulo: 'Disponível', descricao: 'No estoque, pronto para entregar.' },
    COM_AGENTE: { rotulo: 'Com agente', descricao: 'Entregue a um agente missionário.' },
    FINALIZADO: { rotulo: 'Finalizado', descricao: 'Todas as folhas usadas; encerrado.' },
    INATIVO: { rotulo: 'Inativo', descricao: 'Fora de uso (perdido, danificado).' },
  }),
  motivoFim: catalogo(MOTIVOS_FIM, {
    DEVOLUCAO: { rotulo: 'Devolvido', descricao: 'O agente devolveu o talão.' },
    TRANSFERENCIA: { rotulo: 'Transferido', descricao: 'Passou para outro agente.' },
    FINALIZACAO: { rotulo: 'Finalizado', descricao: 'O talão chegou ao fim.' },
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
export const ROTULO_SITUACAO_AGENTE = mapa('situacaoAgente', 'rotulo')
export const DESCRICAO_SITUACAO_AGENTE = mapa('situacaoAgente', 'descricao')
export const ROTULO_SITUACAO_TALAO = mapa('situacaoTalao', 'rotulo')
export const DESCRICAO_SITUACAO_TALAO = mapa('situacaoTalao', 'descricao')
export const ROTULO_MOTIVO_FIM = mapa('motivoFim', 'rotulo')
