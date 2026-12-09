import { type LucideIcon, MoreHorizontal } from 'lucide-react'
import { type KeyboardEvent, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router'

import { cn } from '@/presentation/lib/cn'

import { Dica } from '../ui/dica'

/** Distância mínima entre o painel e a borda da tela. */
const MARGEM = 8

export interface AcaoDaLinha {
  rotulo: string
  icone: LucideIcon
  /** Ação na hora (abrir uma folha, excluir). */
  aoEscolher?: () => void
  /** Ou um destino (editar). */
  para?: string
  /** Excluir e afins: vai para o fim, depois de uma linha, em vermelho. */
  perigo?: boolean
  desabilitada?: boolean
}

/**
 * O "⋯" de uma linha: as ações que não são a principal. A que apaga fica sempre no fim,
 * separada e em vermelho, longe de onde o dedo ou o mouse costuma ir.
 *
 * Funciona como menu: abre com o foco no primeiro item, setas andam, Esc e Tab fecham e
 * devolvem o foco ao botão. O painel vai para fora da tabela (portal, posição fixa junto do
 * botão), para a tabela que rola de lado não cortar o menu; se não couber embaixo, abre para
 * cima. Rolar a tela fecha.
 */
export function MenuAcoes({
  nome,
  acoes,
  className,
}: {
  /** De quem são as ações, para o leitor de tela: "Mais ações: Cesta Família". */
  nome: string
  acoes: AcaoDaLinha[]
  className?: string
}) {
  const [aberto, setAberto] = useState(false)
  const id = useId()
  const raiz = useRef<HTMLDivElement>(null)
  const botao = useRef<HTMLButtonElement>(null)
  const painel = useRef<HTMLDivElement>(null)

  const comuns = acoes.filter((acao) => !acao.perigo)
  const perigosas = acoes.filter((acao) => acao.perigo)

  function itens() {
    return [...(painel.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])].filter(
      (item) => item.getAttribute('aria-disabled') !== 'true',
    )
  }

  function fechar(devolverFoco = true) {
    setAberto(false)
    if (devolverFoco) botao.current?.focus()
  }

  useLayoutEffect(() => {
    const elemento = painel.current
    if (!aberto || !elemento || !botao.current) return
    // Junto do botão, alinhado pela direita. Abre para baixo; se passar do fim da tela e houver
    // espaço em cima, abre para cima. Antes de pintar, para não piscar no lugar errado.
    const caixa = botao.current.getBoundingClientRect()
    const altura = elemento.offsetHeight
    const largura = elemento.offsetWidth
    const cabeEmbaixo = caixa.bottom + 4 + altura + MARGEM <= window.innerHeight
    const paraCima = !cabeEmbaixo && caixa.top - 4 - altura >= MARGEM
    elemento.style.top = `${paraCima ? caixa.top - 4 - altura : caixa.bottom + 4}px`
    elemento.style.left = `${Math.max(MARGEM, Math.min(caixa.right - largura, window.innerWidth - largura - MARGEM))}px`
    elemento.style.transformOrigin = paraCima ? 'bottom right' : 'top right'
    itens()[0]?.focus()
  }, [aberto])

  useEffect(() => {
    if (!aberto) return
    function aoTocarFora(evento: PointerEvent) {
      const alvo = evento.target as Node
      if (!raiz.current?.contains(alvo) && !painel.current?.contains(alvo)) setAberto(false)
    }
    // O painel fica parado na tela: se a página rolar, ele sairia do lado do botão.
    const aoMexer = () => setAberto(false)
    document.addEventListener('pointerdown', aoTocarFora)
    window.addEventListener('scroll', aoMexer, true)
    window.addEventListener('resize', aoMexer)
    return () => {
      document.removeEventListener('pointerdown', aoTocarFora)
      window.removeEventListener('scroll', aoMexer, true)
      window.removeEventListener('resize', aoMexer)
    }
  }, [aberto])

  function aoTeclar(evento: KeyboardEvent<HTMLDivElement>) {
    const lista = itens()
    const atual = lista.indexOf(document.activeElement as HTMLElement)
    const ir = (indice: number) => {
      evento.preventDefault()
      lista[(indice + lista.length) % lista.length]?.focus()
    }
    if (evento.key === 'ArrowDown') ir(atual + 1)
    else if (evento.key === 'ArrowUp') ir(atual - 1)
    else if (evento.key === 'Home') ir(0)
    else if (evento.key === 'End') ir(lista.length - 1)
    else if (evento.key === 'Escape') {
      evento.preventDefault()
      evento.stopPropagation()
      fechar()
    } else if (evento.key === 'Tab') {
      // O painel mora no fim da página: o Tab seguinte tem de partir do botão, na linha.
      evento.preventDefault()
      fechar()
    }
  }

  function item(acao: AcaoDaLinha) {
    const classe = cn(
      // O contorno de foco de sempre, por dentro do item (o fundo sozinho quase não se vê).
      'flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 text-left text-sm font-medium transition-colors duration-150 focus-visible:-outline-offset-2 lg:min-h-9 [&_svg]:size-4 [&_svg]:shrink-0',
      acao.perigo
        ? 'text-perigo hover:bg-perigo-fundo focus-visible:bg-perigo-fundo'
        : 'text-texto-forte hover:bg-gelo focus-visible:bg-gelo',
      acao.desabilitada && 'pointer-events-none opacity-50',
    )
    const Icone = acao.icone
    const conteudo = (
      <>
        <Icone aria-hidden className={acao.perigo ? undefined : 'text-aco'} />
        {acao.rotulo}
      </>
    )
    if (acao.para) {
      return (
        <Link
          key={acao.rotulo}
          role="menuitem"
          viewTransition
          to={acao.para}
          tabIndex={-1}
          aria-disabled={acao.desabilitada || undefined}
          onClick={() => fechar(false)}
          className={classe}
        >
          {conteudo}
        </Link>
      )
    }
    return (
      <button
        key={acao.rotulo}
        type="button"
        role="menuitem"
        tabIndex={-1}
        aria-disabled={acao.desabilitada || undefined}
        onClick={() => {
          if (acao.desabilitada) return
          fechar()
          acao.aoEscolher?.()
        }}
        className={classe}
      >
        {conteudo}
      </button>
    )
  }

  return (
    <div ref={raiz} className={cn('relative', className)} data-sem-clique-da-linha>
      <Dica texto="Mais ações" nome={`Mais ações: ${nome}`}>
        <button
          ref={botao}
          type="button"
          aria-haspopup="menu"
          aria-expanded={aberto}
          aria-controls={aberto ? id : undefined}
          onClick={() => setAberto((agora) => !agora)}
          onKeyDown={(evento) => {
            if (evento.key === 'ArrowDown' && !aberto) {
              evento.preventDefault()
              setAberto(true)
            }
          }}
          className="grid size-11 cursor-pointer place-items-center rounded-lg text-suave transition-colors duration-150 hover:bg-gelo hover:text-texto-forte aria-expanded:bg-gelo aria-expanded:text-texto-forte lg:size-9 [&_svg]:size-5"
        >
          <MoreHorizontal aria-hidden />
        </button>
      </Dica>
      {aberto &&
        createPortal(
          <div
            ref={painel}
            id={id}
            role="menu"
            aria-label={`Ações: ${nome}`}
            onKeyDown={aoTeclar}
            data-sem-clique-da-linha
            className="menu-suspenso fixed top-0 left-0 z-50 min-w-52 rounded-xl bg-superficie p-1.5 shadow-menu"
          >
            {comuns.map(item)}
            {comuns.length > 0 && perigosas.length > 0 && (
              <div role="separator" className="mx-2 my-1.5 border-t border-borda" />
            )}
            {perigosas.map(item)}
          </div>,
          document.body,
        )}
    </div>
  )
}
