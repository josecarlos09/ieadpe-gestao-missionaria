import type {
  ArmazenamentoSessao,
  OuvinteSessao,
  Sessao,
} from '@/application/portas/armazenamento-sessao'
import { PERFIS_USUARIO } from '@/domain/entidades/enumeracoes'

const CHAVE = 'missoes:sessao'

/**
 * Guarda a sessão no sessionStorage: sobrevive ao F5, some ao fechar a aba.
 * O token vale 12 h e não há refresh token; ao expirar, a API responde 401 e a sessão é limpa.
 */
export class ArmazenamentoSessaoNavegador implements ArmazenamentoSessao {
  private readonly armazenamento: Storage
  private readonly ouvintes = new Set<OuvinteSessao>()
  private sessaoAtual: Sessao | null

  constructor(armazenamento: Storage = window.sessionStorage) {
    this.armazenamento = armazenamento
    this.sessaoAtual = this.ler()
  }

  obter(): Sessao | null {
    return this.sessaoAtual
  }

  salvar(sessao: Sessao): void {
    this.armazenamento.setItem(CHAVE, JSON.stringify(sessao))
    this.atualizar(sessao)
  }

  limpar(): void {
    this.armazenamento.removeItem(CHAVE)
    this.atualizar(null)
  }

  observar(ouvinte: OuvinteSessao): () => void {
    this.ouvintes.add(ouvinte)
    return () => this.ouvintes.delete(ouvinte)
  }

  private atualizar(sessao: Sessao | null): void {
    // Mesma referência enquanto nada muda: exigência do useSyncExternalStore.
    this.sessaoAtual = sessao
    this.ouvintes.forEach((ouvinte) => ouvinte(sessao))
  }

  private ler(): Sessao | null {
    try {
      const bruto = this.armazenamento.getItem(CHAVE)
      const sessao: unknown = bruto ? JSON.parse(bruto) : null
      return ehSessaoValida(sessao) ? sessao : null
    } catch {
      return null
    }
  }
}

function ehSessaoValida(valor: unknown): valor is Sessao {
  const sessao = valor as Sessao | null
  return (
    typeof sessao?.token === 'string' &&
    typeof sessao.usuario?.id === 'string' &&
    typeof sessao.usuario.nome === 'string' &&
    typeof sessao.usuario.login === 'string' &&
    (PERFIS_USUARIO as readonly string[]).includes(sessao.usuario.perfil)
  )
}
