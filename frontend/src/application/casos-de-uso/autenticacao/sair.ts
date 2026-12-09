import type { ArmazenamentoSessao } from '@/application/portas/armazenamento-sessao'
import type { RepositorioAutenticacao } from '@/application/portas/repositorio-autenticacao'

/**
 * Encerra a sessão. A sessão local sai na hora (a tela não espera a rede) e, em seguida, a API é avisada
 * (POST /autenticacao/logout, 04/12/2026) para invalidar o token no servidor: antes ele continuava valendo até
 * expirar. Se o aviso falhar (sem sinal), a sessão local já saiu; o token expira sozinho.
 */
export class Sair {
  private readonly armazenamento: ArmazenamentoSessao
  private readonly repositorio?: Pick<RepositorioAutenticacao, 'encerrarSessao'>

  constructor(
    armazenamento: ArmazenamentoSessao,
    repositorio?: Pick<RepositorioAutenticacao, 'encerrarSessao'>,
  ) {
    this.armazenamento = armazenamento
    this.repositorio = repositorio
  }

  executar(): Promise<void> {
    const token = this.armazenamento.obter()?.token
    this.armazenamento.limpar()
    if (!token || !this.repositorio) return Promise.resolve()
    return this.repositorio.encerrarSessao(token).catch(() => undefined)
  }
}
