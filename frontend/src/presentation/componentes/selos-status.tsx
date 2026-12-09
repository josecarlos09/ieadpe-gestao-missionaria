import { CircleCheck, CircleSlash, CircleX } from 'lucide-react'

import type { ResultadoAuditoria, StatusUsuario } from '@/domain/entidades/enumeracoes'

import {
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
