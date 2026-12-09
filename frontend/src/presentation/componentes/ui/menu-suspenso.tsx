import { type ReactNode, useEffect, useId, useRef, useState } from 'react'

import { cn } from '@/presentation/lib/cn'

/**
 * Painel que abre sob um botão (sino de alertas, menu do usuário). Fecha no Esc, ao tocar fora
 * e ao escolher um item; o foco volta para o botão. É um "mostrar/esconder" simples
 * (aria-expanded + aria-controls): os itens são links e botões comuns, navegáveis com Tab.
 */
export function MenuSuspenso({
  gatilho,
  rotulo,
  children,
  alinhar = 'direita',
  className,
  classeGatilho,
}: {
  /** O conteúdo visível do botão. */
  gatilho: ReactNode
  /** Nome do botão para leitor de tela, quando o conteúdo visível não basta. */
  rotulo?: string
  /** Recebe `fechar`, para os itens fecharem o painel ao serem escolhidos. */
  children: (fechar: () => void) => ReactNode
  alinhar?: 'direita' | 'esquerda'
  className?: string
  classeGatilho?: string
}) {
  const [aberto, setAberto] = useState(false)
  const id = useId()
  const raiz = useRef<HTMLDivElement>(null)
  const botao = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!aberto) return
    function aoTocarFora(evento: PointerEvent) {
      if (!raiz.current?.contains(evento.target as Node)) setAberto(false)
    }
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === 'Escape') {
        setAberto(false)
        botao.current?.focus()
      }
    }
    document.addEventListener('pointerdown', aoTocarFora)
    document.addEventListener('keydown', aoTeclar)
    return () => {
      document.removeEventListener('pointerdown', aoTocarFora)
      document.removeEventListener('keydown', aoTeclar)
    }
  }, [aberto])

  // Fechou com o foco perdido (item escolhido, Esc): o foco volta para o botão.
  const jaAbriu = useRef(false)
  useEffect(() => {
    if (aberto) {
      jaAbriu.current = true
      return
    }
    if (jaAbriu.current && document.activeElement === document.body) botao.current?.focus()
  }, [aberto])

  const fechar = () => setAberto(false)

  return (
    <div ref={raiz} className="relative">
      <button
        ref={botao}
        type="button"
        aria-expanded={aberto}
        aria-controls={id}
        aria-label={rotulo}
        onClick={() => setAberto((agora) => !agora)}
        className={cn(
          'flex cursor-pointer items-center gap-2 rounded-lg transition-colors duration-150 hover:bg-gelo aria-expanded:bg-gelo',
          classeGatilho,
        )}
      >
        {gatilho}
      </button>
      <div
        id={id}
        hidden={!aberto}
        className={cn(
          'menu-suspenso absolute top-full z-40 mt-2 min-w-60 rounded-xl bg-superficie p-1.5 shadow-menu',
          alinhar === 'direita' ? 'right-0' : 'left-0',
          className,
        )}
      >
        {aberto && children(fechar)}
      </div>
    </div>
  )
}
