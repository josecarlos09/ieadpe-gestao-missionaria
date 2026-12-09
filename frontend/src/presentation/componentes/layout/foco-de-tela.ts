import { type RefObject, useEffect, useRef } from 'react'

/** Quantas vezes procura o título da tela nova (as telas chegam sob demanda). */
const TENTATIVAS = 20
const INTERVALO_MS = 50

/**
 * Trocou de tela: o foco vai para o título dela (o `h1`), e o leitor de tela anuncia onde a
 * pessoa chegou. Sem isso, o foco ficava no link tocado, que já nem existe na tela nova.
 *
 * Não mexe na primeira tela (o navegador cuida) nem quando a tela nova já pôs o foco em algo
 * dela (um campo, uma folha). Só o caminho conta: trocar um filtro (?ver=, ?cliente=) não move
 * o foco de quem está digitando.
 */
export function useFocoNaTrocaDeTela(caminho: string, conteudo: RefObject<HTMLElement | null>) {
  // O caminho de onde se veio. Comparar com ele (e não marcar "já passei pela primeira vez")
  // aguenta o efeito rodar duas vezes no modo estrito do React sem roubar o foco ao abrir.
  const anterior = useRef(caminho)

  useEffect(() => {
    if (anterior.current === caminho) return
    anterior.current = caminho
    let tentativas = 0
    let relogio: number | undefined
    const focar = () => {
      const area = conteudo.current
      if (!area) return
      const titulo = area.querySelector<HTMLElement>('h1')
      if (!titulo && tentativas++ < TENTATIVAS) {
        relogio = window.setTimeout(focar, INTERVALO_MS)
        return
      }
      const ativo = document.activeElement
      if (ativo && ativo !== document.body && area.contains(ativo)) return
      const alvo = titulo ?? area
      if (!alvo.hasAttribute('tabindex')) alvo.setAttribute('tabindex', '-1')
      alvo.focus({ preventScroll: true })
    }
    relogio = window.setTimeout(focar, 0)
    return () => window.clearTimeout(relogio)
  }, [caminho, conteudo])
}
