import {
  BookOpen,
  Building2,
  CalendarDays,
  Landmark,
  type LucideIcon,
  MapPinned,
  UsersRound,
} from 'lucide-react'

import type { TipoRelatorio } from '@/domain/entidades/financeiro'

/** Recortes que um relatório oferece além do período. */
export type RecorteRelatorio = 'talao' | 'areaId' | 'congregacaoId' | 'agenteId'

export const RECORTES: readonly RecorteRelatorio[] = [
  'talao',
  'areaId',
  'congregacaoId',
  'agenteId',
]

interface DefinicaoRelatorio {
  /** Nome da aba. */
  titulo: string
  /** Uma linha: o que o relatório responde. */
  descricao: string
  icone: LucideIcon
  /**
   * Só os recortes que fazem sentido para o relatório, na ordem em que aparecem: filtrar o relatório por área
   * por uma área daria uma linha só; o geral de Caruaru é o campo inteiro.
   */
  recortes: readonly RecorteRelatorio[]
}

/** As abas, na ordem da tela. */
export const ORDEM_RELATORIOS: readonly TipoRelatorio[] = [
  'arrecadacao-periodo',
  'por-agente',
  'por-area',
  'por-congregacao',
  'por-talao',
  'geral',
]

export const DEFINICOES_RELATORIOS: Record<TipoRelatorio, DefinicaoRelatorio> = {
  'arrecadacao-periodo': {
    titulo: 'Por período',
    descricao:
      'Cada prestação de contas do período, dia a dia, com talão, agente, congregação e área.',
    icone: CalendarDays,
    recortes: ['areaId', 'congregacaoId', 'agenteId'],
  },
  'por-agente': {
    titulo: 'Por agente',
    descricao: 'Quanto cada agente arrecadou no período, com o histórico de cada mês.',
    icone: UsersRound,
    recortes: ['areaId', 'congregacaoId'],
  },
  'por-area': {
    titulo: 'Por área',
    descricao: 'O total de cada área do campo, com quantas congregações e agentes contribuíram.',
    icone: MapPinned,
    recortes: [],
  },
  'por-congregacao': {
    titulo: 'Por congregação',
    descricao: 'O total de cada congregação, com a área a que pertence e o histórico de cada mês.',
    icone: Building2,
    recortes: ['areaId'],
  },
  'por-talao': {
    titulo: 'Por talão',
    descricao:
      'Cada talão com prestação de contas no período: agente, folhas, valor e a última prestação.',
    icone: BookOpen,
    recortes: ['talao', 'areaId', 'congregacaoId', 'agenteId'],
  },
  geral: {
    titulo: 'Geral de Caruaru',
    descricao: 'O campo inteiro no período, por valor de folha do talão.',
    icone: Landmark,
    recortes: [],
  },
}
