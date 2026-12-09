import { X } from 'lucide-react'
import type { ReactNode } from 'react'

import { cn } from '@/presentation/lib/cn'

/**
 * Um filtro em uso, que sai com um toque: "Vendas de Ana Lima ×". A pílula inteira é o botão,
 * para o alvo ser grande (44px no celular, 36px no computador). O leitor de tela ouve a ação
 * antes do filtro: "Tirar o filtro: Vendas de Ana Lima".
 */
export function PilulaFiltro({
  children,
  aoRemover,
  rotuloRemover = 'Tirar o filtro',
  className,
}: {
  /** O filtro como se lê. Destaque o valor com `<strong>` (ex.: Entrega: <strong>A entregar</strong>). */
  children: ReactNode
  aoRemover: () => void
  /** O começo do nome acessível, antes do texto do filtro. */
  rotuloRemover?: string
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={aoRemover}
      className={cn(
        'inline-flex min-h-11 max-w-full cursor-pointer items-center gap-1.5 rounded-full bg-acao-suave py-1 pr-2.5 pl-3 text-left text-sm text-acao transition-colors duration-150 select-none hover:bg-acao-suave-hover lg:min-h-8 [&_strong]:font-semibold',
        className,
      )}
    >
      <span className="sr-only">{rotuloRemover}:</span> <span className="min-w-0">{children}</span>
      <X className="size-3.5 shrink-0 text-acao/70" aria-hidden />
    </button>
  )
}
