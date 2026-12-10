import type { TipoRelatorio } from './financeiro'

/** Relatório enviado por e-mail (ou tentativa que falhou e pode ser reenviada). */
export interface EnvioEmail {
  id: string
  relatorio: TipoRelatorio
  titulo: string
  formato: 'pdf' | 'xlsx'
  filtros: Record<string, string>
  destinatario: string
  assunto: string
  mensagem?: string
  situacao: 'ENVIADO' | 'FALHOU'
  erro?: string
  tentativas: number
  enviadoPor?: string
  criadoEm: Date
  enviadoEm?: Date
  reenvioDeId?: string
}

export interface PedidoEnvioEmail {
  tipo: TipoRelatorio
  formato: 'pdf' | 'xlsx'
  desde: Date
  ate: Date
  areaId?: string
  congregacaoId?: string
  agenteId?: string
  destinatario: string
  assunto?: string
  mensagem?: string
}

export const TIPOS_IMPORTACAO = ['AGENTES', 'TALOES', 'PRESTACOES'] as const
export type TipoImportacao = (typeof TIPOS_IMPORTACAO)[number]

export const ROTULO_TIPO_IMPORTACAO: Record<TipoImportacao, string> = {
  AGENTES: 'Agentes missionários',
  TALOES: 'Talões',
  PRESTACOES: 'Prestações de contas',
}

export type SituacaoImportacao = 'ENVIADA' | 'VALIDADA' | 'CONCLUIDA' | 'DESCARTADA'
export type SituacaoLinha = 'VALIDA' | 'DUPLICADA' | 'ERRO' | 'IMPORTADA'

export interface CampoImportacao {
  chave: string
  rotulo: string
  obrigatorio: boolean
  exemplo: string
}

export interface Importacao {
  id: string
  tipo: TipoImportacao
  arquivoNome: string
  situacao: SituacaoImportacao
  colunas: string[]
  mapeamento: Record<string, string>
  campos: CampoImportacao[]
  linhasTotal: number
  linhasValidas: number
  linhasDuplicadas: number
  linhasErro: number
  linhasImportadas: number
  jaImportado: boolean
  enviadoPor?: string
  criadoEm: Date
  concluidoEm?: Date
}

export interface LinhaImportacao {
  numeroLinha: number
  dados: Record<string, string>
  situacao: SituacaoLinha
  mensagens: string[]
}
