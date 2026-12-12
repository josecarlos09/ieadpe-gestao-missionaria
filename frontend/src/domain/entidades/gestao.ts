/** Áreas e congregações. Toda congregação pertence a uma área. */
export type TipoCadastroApoio = 'areas' | 'congregacoes'

export interface CadastroApoio {
  id: string
  nome: string
  ativo: boolean
  versao: number
  /** Só congregação: a área a que pertence (ausente em congregação antiga ainda sem área). */
  area?: { id: string; nome: string; ativo: boolean }
  /** Só na listagem de áreas: quantas congregações a área tem. */
  totalCongregacoes?: number
}

/** O que se cadastra ou edita: o nome e, numa congregação, a área (obrigatória). */
export interface DadosCadastroApoio {
  nome: string
  areaId?: string
}

export interface Referencia {
  id: string
  nome: string
}

export const SITUACOES_AGENTE = ['ATIVO', 'INATIVO'] as const
export type SituacaoAgente = (typeof SITUACOES_AGENTE)[number]

export interface Agente {
  id: string
  nome: string
  cpf?: string
  telefone?: string
  email?: string
  congregacao: Referencia
  area: Referencia
  situacao: SituacaoAgente
  dataCadastro: Date
  observacoes?: string
  /** Login do acesso ao sistema, quando o agente tem acesso. */
  usuarioLogin?: string
  quantidadeTaloesComAgente: number
  versao: number
}

export interface AcessoAgente {
  login: string
  senha: string
}

export interface DadosAgente {
  nome: string
  cpf?: string
  telefone?: string
  email?: string
  congregacaoId: string
  areaId: string
  /** Quando entrou no departamento; vazio = hoje (no cadastro) ou mantém (na edição). */
  dataCadastro?: Date
  observacoes?: string
  /** Só no cadastro: cria o usuário AGENTE junto. */
  acesso?: AcessoAgente
}

/** Os únicos valores de talão que existem (R$). */
export const VALORES_FACE = [2, 10, 20, 50, 100] as const
export type ValorFace = (typeof VALORES_FACE)[number]

export const SITUACOES_TALAO = ['DISPONIVEL', 'COM_AGENTE', 'FINALIZADO', 'INATIVO'] as const
export type SituacaoTalao = (typeof SITUACOES_TALAO)[number]

export const MOTIVOS_FIM = ['DEVOLUCAO', 'TRANSFERENCIA', 'FINALIZACAO'] as const
export type MotivoFim = (typeof MOTIVOS_FIM)[number]

export interface Talao {
  id: string
  numero: string
  valorFace: number
  situacao: SituacaoTalao
  agenteAtual?: Referencia
  observacoes?: string
  criadoEm: Date
  versao: number
  /** Quando foi entregue ao agente atual (só enquanto está com um agente). */
  entregueEm?: Date
}

export interface DadosTalao {
  numero: string
  valorFace: ValorFace
  observacoes?: string
}

export interface Associacao {
  id: string
  agente: Referencia
  inicio: Date
  fim?: Date
  motivoFim?: MotivoFim
  responsavel?: string
}

/** Talão como o agente o vê: sem revelar com quem está depois de transferido. */
export interface MeuTalao {
  id: string
  numero: string
  valorFace: number
  situacao: SituacaoTalao
  comigo: boolean
}
