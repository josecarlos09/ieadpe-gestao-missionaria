import type { createBrowserRouter } from 'react-router'

type Roteador = ReturnType<typeof createBrowserRouter>

/**
 * Para onde a troca de tela vai, olhando só o caminho:
 * - "avanca": entra num detalhe da mesma área (Fichas → uma ficha, ficha → editar);
 * - "volta": sai do detalhe para a área de cima (uma ficha → Fichas, salvar → lista);
 * - "lado": troca de área pelo menu, ou fica no mesmo lugar.
 * A folha CSS usa isso para deslizar a tela na direção certa.
 */
export type DirecaoTela = 'avanca' | 'volta' | 'lado'

function partes(caminho: string): string[] {
  return (caminho.split(/[?#]/)[0] ?? '').split('/').filter(Boolean)
}

function comecaCom(maior: string[], menor: string[]): boolean {
  return menor.every((parte, i) => maior[i] === parte)
}

export function direcaoDaTroca(de: string, para: string): DirecaoTela {
  const antes = partes(de)
  const depois = partes(para)
  // Do Início ("/") para qualquer área é troca pelo menu, não um detalhe.
  if (antes.length > 0 && depois.length > antes.length && comecaCom(depois, antes)) return 'avanca'
  if (depois.length > 0 && depois.length < antes.length && comecaCom(antes, depois)) return 'volta'
  return 'lado'
}

/**
 * Só troca de caminho anima. Mudar filtro, busca ou página da lista (só o "?…" muda) não pode
 * esmaecer a tela a cada letra digitada.
 */
export function mudaDeCaminho(para: unknown, caminhoAtual: string): boolean {
  if (typeof para === 'string') {
    if (para === '' || para.startsWith('?') || para.startsWith('#')) return false
    // Caminho relativo ("editar", ".."): é outra tela.
    if (!para.startsWith('/')) return true
    return partes(para).join('/') !== partes(caminhoAtual).join('/')
  }
  if (para && typeof para === 'object' && 'pathname' in para) {
    const { pathname } = para as { pathname?: string }
    return pathname !== undefined && mudaDeCaminho(pathname, caminhoAtual)
  }
  return false
}

/**
 * Liga a transição de tela (View Transitions) em toda navegação que troca de caminho, e não só
 * nos links do menu: abrir uma ficha da lista, salvar e voltar, "Tentar de novo". Quem já pede
 * `viewTransition` (true ou false) no link continua mandando. Sem suporte no navegador (Safari
 * antigo, alguns Android), nada muda: a tela troca na hora, como antes.
 *
 * Também marca em <html data-troca-tela> a direção da troca, antes de o navegador montar a
 * transição; a folha CSS desliza a tela para a esquerda ao avançar e para a direita ao voltar.
 */
export function comTransicaoDeTela(roteador: Roteador): Roteador {
  const documento = typeof window === 'undefined' ? undefined : window.document
  if (!documento || typeof documento.startViewTransition !== 'function') return roteador

  const navegarOriginal = roteador.navigate.bind(roteador)
  roteador.navigate = ((para: unknown, opcoes?: Record<string, unknown>) => {
    if (typeof para === 'number') return navegarOriginal(para)
    const pedido = opcoes?.viewTransition
    const anima =
      typeof pedido === 'boolean' ? pedido : mudaDeCaminho(para, roteador.state.location.pathname)
    return navegarOriginal(para as Parameters<Roteador['navigate']>[0], {
      ...opcoes,
      viewTransition: anima,
    })
  }) as Roteador['navigate']

  let caminhoAnterior = roteador.state.location.pathname
  roteador.subscribe((estado) => {
    const caminho = estado.location.pathname
    if (caminho === caminhoAnterior) return
    documento.documentElement.dataset.trocaTela = direcaoDaTroca(caminhoAnterior, caminho)
    caminhoAnterior = caminho
  })
  return roteador
}
