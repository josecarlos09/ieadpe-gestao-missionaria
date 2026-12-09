import type { UsuarioLogado } from '@/domain/entidades/usuario'

export interface Sessao {
  token: string
  usuario: UsuarioLogado
}

export type OuvinteSessao = (sessao: Sessao | null) => void

/** Onde a sessão fica guardada entre recarregamentos da página. */
export interface ArmazenamentoSessao {
  obter(): Sessao | null
  salvar(sessao: Sessao): void
  limpar(): void
  /** Avisa sempre que a sessão mudar. Devolve a função que cancela o aviso. */
  observar(ouvinte: OuvinteSessao): () => void
}

/**
 * Marca, na aba, que a sessão terminou sem a pessoa pedir (token expirado, sessão encerrada em outro lugar,
 * usuário inativado): a tela de login avisa o motivo uma vez.
 */
export const CHAVE_SESSAO_ENCERRADA = 'missoes:sessao-encerrada'
