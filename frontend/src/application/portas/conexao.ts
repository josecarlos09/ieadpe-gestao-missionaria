/**
 * Situação da conexão com o sistema, vista pela interface (26/11/2026). A implementação confere a
 * API de verdade (não basta o navegador dizer que está online) e tenta de novo com espera progressiva.
 */
export type SituacaoConexao =
  'conectado' | 'sem-internet' | 'servidor-indisponivel' | 'reconectando' | 'restabelecida'

export interface EstadoConexao {
  situacao: SituacaoConexao
  /** Próxima tentativa automática (ms desde 1970), quando houver. */
  proximaTentativaEm?: number
  tentativas: number
  /** Passou do limite de tentativas automáticas: só tenta de novo quando a pessoa pedir. */
  esgotou: boolean
  ultimaQueda?: 'sem-internet' | 'servidor'
}

export interface FonteConexao {
  estado(): EstadoConexao
  observar(ouvinte: (estado: EstadoConexao) => void): () => void
  /** Confere a API na hora (botão "Tentar agora"). */
  tentarAgora(): void
  /** Chamado quando a conexão volta (para recarregar o que está na tela). */
  aoRestabelecer(acao: () => void): () => void
}
