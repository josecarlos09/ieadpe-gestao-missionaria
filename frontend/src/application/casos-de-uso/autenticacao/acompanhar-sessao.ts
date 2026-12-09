import type {
  ArmazenamentoSessao,
  OuvinteSessao,
  Sessao,
} from '@/application/portas/armazenamento-sessao'

/** Permite à interface ler a sessão atual e reagir quando ela muda (login, logout, token expirado). */
export class AcompanharSessao {
  private readonly armazenamento: ArmazenamentoSessao

  constructor(armazenamento: ArmazenamentoSessao) {
    this.armazenamento = armazenamento
  }

  atual(): Sessao | null {
    return this.armazenamento.obter()
  }

  observar(ouvinte: OuvinteSessao): () => void {
    return this.armazenamento.observar(ouvinte)
  }
}
