import type { LucideIcon } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'

import { cn } from '@/presentation/lib/cn'

/** Superfície branca sobre o chão gelo. Nunca aninhe um cartão dentro de outro. */
export function Cartao({ className, ...props }: ComponentProps<'section'>) {
  return (
    <section
      className={cn(
        'rounded-xl border border-borda/80 bg-superficie p-5 shadow-cartao lg:p-6',
        className,
      )}
      {...props}
    />
  )
}

/**
 * Título de um cartão. Com `icone` (e, se quiser, `descricao`), vira o cabeçalho padrão das
 * seções de formulário: ícone num chip, título e uma linha explicando o que se preenche ali.
 */
export function TituloCartao({
  className,
  icone: Icone,
  descricao,
  children,
  ...props
}: ComponentProps<'h2'> & { icone?: LucideIcon; descricao?: ReactNode }) {
  if (!Icone) {
    return (
      <h2
        className={cn('font-titulo text-base font-semibold text-texto-forte', className)}
        {...props}
      >
        {children}
      </h2>
    )
  }
  // O ícone fica só como pista no código: na tela, o título forte já organiza a seção.
  void Icone
  return (
    <div className={cn('min-w-0', className)}>
      <h2 className="font-titulo text-base leading-tight font-semibold text-texto-forte" {...props}>
        {children}
      </h2>
      {descricao && <p className="mt-1 text-sm text-suave">{descricao}</p>}
    </div>
  )
}

export function DescricaoCartao({ className, ...props }: ComponentProps<'p'>) {
  return <p className={cn('text-rotulo text-suave', className)} {...props} />
}
