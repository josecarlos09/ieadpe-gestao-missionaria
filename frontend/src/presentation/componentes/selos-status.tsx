import {
  BookCheck,
  BookOpen,
  CircleCheck,
  CircleSlash,
  CircleX,
  UserRoundCheck,
} from 'lucide-react'

import type { ResultadoAuditoria, StatusUsuario } from '@/domain/entidades/enumeracoes'
import type { SituacaoAgente, SituacaoTalao } from '@/domain/entidades/gestao'

import {
  DESCRICAO_SITUACAO_AGENTE,
  DESCRICAO_SITUACAO_TALAO,
  ROTULO_SITUACAO_AGENTE,
  ROTULO_SITUACAO_TALAO,
  DESCRICAO_STATUS_USUARIO,
  ROTULO_RESULTADO_AUDITORIA,
  ROTULO_STATUS_USUARIO,
} from './rotulos-status'
import { Selo } from './ui/selo'

/**
 * Status sempre com cor + ícone + palavra (nunca só cor): quem lê ao sol, ou não distingue
 * verde de vermelho, entende do mesmo jeito.
 */
const STATUS_USUARIO = {
  ATIVO: { tom: 'sucesso', icone: CircleCheck },
  INATIVO: { tom: 'neutro', icone: CircleSlash },
} as const

export function SeloUsuario({ status }: { status: StatusUsuario }) {
  const { tom, icone } = STATUS_USUARIO[status]
  return (
    <Selo tom={tom} icone={icone} title={DESCRICAO_STATUS_USUARIO[status]}>
      {ROTULO_STATUS_USUARIO[status]}
    </Selo>
  )
}

/** Área ou congregação: ativa (aparece nas opções de cadastro) ou inativa (só no histórico). */
export function SeloAtivo({ ativo }: { ativo: boolean }) {
  return (
    <Selo
      tom={ativo ? 'sucesso' : 'neutro'}
      icone={ativo ? CircleCheck : CircleSlash}
      title={
        ativo
          ? 'Aparece nas opções de cadastro.'
          : 'Fora das opções de cadastro; continua no histórico.'
      }
    >
      {ativo ? 'Ativa' : 'Inativa'}
    </Selo>
  )
}

const RESULTADO = {
  SUCESSO: { tom: 'sucesso', icone: CircleCheck },
  FALHA: { tom: 'perigo', icone: CircleX },
} as const

export function SeloResultado({ resultado }: { resultado: ResultadoAuditoria }) {
  const { tom, icone } = RESULTADO[resultado]
  return (
    <Selo tom={tom} icone={icone}>
      {ROTULO_RESULTADO_AUDITORIA[resultado]}
    </Selo>
  )
}

const SITUACAO_AGENTE = {
  ATIVO: { tom: 'sucesso', icone: CircleCheck },
  INATIVO: { tom: 'neutro', icone: CircleSlash },
} as const

export function SeloAgente({ situacao }: { situacao: SituacaoAgente }) {
  const { tom, icone } = SITUACAO_AGENTE[situacao]
  return (
    <Selo tom={tom} icone={icone} title={DESCRICAO_SITUACAO_AGENTE[situacao]}>
      {ROTULO_SITUACAO_AGENTE[situacao]}
    </Selo>
  )
}

const SITUACAO_TALAO = {
  DISPONIVEL: { tom: 'acao', icone: BookOpen },
  COM_AGENTE: { tom: 'atencao', icone: UserRoundCheck },
  FINALIZADO: { tom: 'sucesso', icone: BookCheck },
  INATIVO: { tom: 'neutro', icone: CircleSlash },
} as const

export function SeloTalao({ situacao }: { situacao: SituacaoTalao }) {
  const { tom, icone } = SITUACAO_TALAO[situacao]
  return (
    <Selo tom={tom} icone={icone} title={DESCRICAO_SITUACAO_TALAO[situacao]}>
      {ROTULO_SITUACAO_TALAO[situacao]}
    </Selo>
  )
}
