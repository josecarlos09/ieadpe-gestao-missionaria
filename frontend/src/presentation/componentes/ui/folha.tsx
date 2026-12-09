import { X } from 'lucide-react'
import { type PointerEvent, type ReactNode, useCallback, useEffect, useRef, useState } from 'react'

import { cn } from '@/presentation/lib/cn'

import { Botao } from './botao'

interface FolhaProps {
  aberta: boolean
  aoFechar: () => void
  titulo: string
  children: ReactNode
  className?: string
  /**
   * Há algo digitado e não salvo: fechar pela pessoa (X, Esc, toque fora, arrastar) pergunta
   * antes, dentro da própria folha. Fechar porque a ação terminou (`aberta` false) não pergunta.
   */
  sujo?: boolean
}

/** Tempo máximo da saída; passa disso, fecha mesmo sem o fim da animação. */
const LIMITE_SAIDA_MS = 260
/** Arrastou mais que isso (ou rápido), a folha desce; menos, volta para o lugar. */
const ARRASTO_PARA_FECHAR_PX = 90
const VELOCIDADE_PARA_FECHAR = 0.5 // px por ms
const SO_NO_CELULAR = '(max-width: 1023px)'

/**
 * Folha que sobe da parte de baixo da tela (padrão de celular), sobre <dialog> nativo:
 * prende o foco, fecha no Esc, no X e ao tocar fora.
 * Ao abrir, o foco vai para o elemento com `data-autofocus` (se houver); senão, o navegador
 * escolhe o primeiro botão. O autoFocus do React não serve: ele roda antes de o diálogo abrir.
 *
 * Fechar sempre desce a folha antes (X, Esc, toque fora ou `aberta` virando false); só no
 * fim `aoFechar` é chamado. Quem quer fechar ao terminar uma ação passa `aberta={false}`
 * em vez de desmontar a folha, para a saída aparecer.
 */
export function Folha({ aberta, aoFechar, titulo, children, className, sujo }: FolhaProps) {
  const dialogo = useRef<HTMLDialogElement>(null)
  const [perguntando, setPerguntando] = useState(false)
  const continuar = useRef<HTMLButtonElement>(null)
  /** Desfaz uma saída em andamento (a folha reabriu antes de terminar de descer). */
  const cancelarSaida = useRef<() => void>(undefined)

  const fechar = useCallback(() => {
    const elemento = dialogo.current
    if (!elemento?.open || 'saindo' in elemento.dataset) return
    elemento.dataset.saindo = ''
    let acabou = false
    const terminar = () => {
      if (acabou) return
      acabou = true
      cancelarSaida.current = undefined
      delete elemento.dataset.saindo
      if (elemento.open) elemento.close()
    }
    elemento.addEventListener('animationend', terminar, { once: true })
    const relogio = setTimeout(terminar, LIMITE_SAIDA_MS)
    cancelarSaida.current = () => {
      acabou = true
      cancelarSaida.current = undefined
      clearTimeout(relogio)
      elemento.removeEventListener('animationend', terminar)
      delete elemento.dataset.saindo
    }
  }, [])

  /** A pessoa pediu para fechar: com algo digitado, pergunta antes. */
  function pedirParaFechar() {
    if (sujo) setPerguntando(true)
    else fechar()
  }

  useEffect(() => {
    if (perguntando) continuar.current?.focus()
  }, [perguntando])

  // Arrastar pelo topo (alça e título) para baixo fecha, como as folhas do celular.
  const arrasto = useRef<{ inicioY: number; inicioT: number; deslocamento: number }>(undefined)

  function comecarArrasto(evento: PointerEvent<HTMLDivElement>) {
    const elemento = dialogo.current
    // Toque num botão do topo (o X) não é arrasto.
    if ((evento.target as Element).closest('button')) return
    if (!elemento || !window.matchMedia?.(SO_NO_CELULAR).matches) return
    evento.currentTarget.setPointerCapture(evento.pointerId)
    arrasto.current = { inicioY: evento.clientY, inicioT: evento.timeStamp, deslocamento: 0 }
    elemento.style.animation = 'none'
    elemento.style.transition = 'none'
  }

  function arrastar(evento: PointerEvent<HTMLDivElement>) {
    const elemento = dialogo.current
    if (!elemento || !arrasto.current) return
    const deslocamento = Math.max(0, evento.clientY - arrasto.current.inicioY)
    arrasto.current.deslocamento = deslocamento
    elemento.style.transform = `translateY(${deslocamento}px)`
  }

  function soltar(evento: PointerEvent<HTMLDivElement>) {
    const elemento = dialogo.current
    const dados = arrasto.current
    arrasto.current = undefined
    if (!elemento || !dados) return
    const tempo = Math.max(1, evento.timeStamp - dados.inicioT)
    const desce =
      dados.deslocamento > ARRASTO_PARA_FECHAR_PX ||
      (dados.deslocamento > 24 && dados.deslocamento / tempo > VELOCIDADE_PARA_FECHAR)
    const limpar = () => {
      elemento.style.removeProperty('transform')
      elemento.style.removeProperty('transition')
      elemento.style.removeProperty('animation')
    }
    if (!desce || sujo) {
      // Com algo digitado, a folha volta para o lugar e pergunta.
      if (desce) setPerguntando(true)
      elemento.style.transition = 'transform 220ms var(--ease-saida)'
      elemento.style.transform = 'translateY(0)'
      setTimeout(limpar, 230)
      return
    }
    // Continua de onde o dedo soltou, e o fundo clareia junto (data-saindo).
    elemento.dataset.saindo = ''
    elemento.style.transition = 'transform 180ms cubic-bezier(0.4, 0, 1, 1)'
    elemento.style.transform = 'translateY(100%)'
    setTimeout(() => {
      delete elemento.dataset.saindo
      if (elemento.open) elemento.close()
      limpar()
    }, 190)
  }

  useEffect(() => {
    const elemento = dialogo.current
    if (!elemento) return
    // Reabriu enquanto descia (ex.: "Continuar preenchendo" e logo outro "Cancelar"): a saída
    // pendente não pode fechar a folha que acabou de ser pedida de volta.
    if (aberta && cancelarSaida.current) {
      cancelarSaida.current()
      elemento.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    } else if (aberta && !elemento.open) {
      elemento.showModal()
      elemento.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    }
    if (!aberta && elemento.open) fechar()
  }, [aberta, fechar])

  return (
    <dialog
      ref={dialogo}
      aria-label={titulo}
      onClose={aoFechar}
      onCancel={(evento) => {
        evento.preventDefault()
        if (perguntando) setPerguntando(false)
        else pedirParaFechar()
      }}
      onClick={(evento) => {
        if (evento.target === evento.currentTarget) pedirParaFechar()
      }}
      className={cn(
        'folha m-0 mt-auto max-h-[85dvh] w-full max-w-none rounded-t-2xl bg-superficie p-0 text-texto shadow-folha',
        'lg:mx-auto lg:mb-auto lg:max-w-lg lg:rounded-2xl lg:shadow-elevado',
        className,
      )}
    >
      <div
        onPointerDown={comecarArrasto}
        onPointerMove={arrastar}
        onPointerUp={soltar}
        onPointerCancel={soltar}
        className="relative flex touch-none items-center justify-between border-b border-borda px-5 pt-4 pb-3 lg:touch-auto lg:pt-4"
      >
        {/* A alça diz que dá para puxar para baixo. */}
        <span
          aria-hidden
          className="absolute top-1.5 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full bg-prata lg:hidden"
        />
        <h2 className="font-titulo text-base font-semibold text-texto-forte">{titulo}</h2>
        <button
          type="button"
          onClick={pedirParaFechar}
          aria-label="Fechar"
          className="-mr-2 grid size-11 cursor-pointer place-items-center rounded-lg text-suave transition-colors hover:bg-gelo hover:text-texto-forte lg:size-9"
        >
          <X className="size-5" aria-hidden />
        </button>
      </div>
      {perguntando && (
        <div
          role="alert"
          className="mx-3 mt-3 flex flex-col gap-3 rounded-xl bg-atencao-fundo p-3.5 text-sm text-atencao"
        >
          <p className="font-medium">O que você digitou vai se perder.</p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Botao
              variante="perigo-contorno"
              tamanho="pequeno"
              onClick={() => {
                setPerguntando(false)
                fechar()
              }}
            >
              Fechar sem salvar
            </Botao>
            <Botao ref={continuar} tamanho="pequeno" onClick={() => setPerguntando(false)}>
              Continuar preenchendo
            </Botao>
          </div>
        </div>
      )}
      <div className="overflow-y-auto px-3 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {children}
      </div>
    </dialog>
  )
}
