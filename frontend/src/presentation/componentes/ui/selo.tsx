import { cva, type VariantProps } from 'class-variance-authority'
import type { LucideIcon } from 'lucide-react'
import type { ComponentProps } from 'react'

import { cn } from '@/presentation/lib/cn'

const variantesSelo = cva(
  'inline-flex items-center gap-1.5 rounded-full py-0.5 pr-2.5 pl-2 text-xs leading-5 font-semibold whitespace-nowrap before:size-1.5 before:shrink-0 before:rounded-full before:bg-current before:opacity-80',
  {
    variants: {
      tom: {
        neutro: 'bg-gelo text-ardosia',
        sucesso: 'bg-sucesso-fundo text-sucesso',
        atencao: 'bg-atencao-fundo text-atencao',
        perigo: 'bg-perigo-fundo text-perigo',
        acao: 'bg-acao-suave text-acao',
      },
    },
    defaultVariants: { tom: 'neutro' },
  },
)

type SeloProps = ComponentProps<'span'> &
  VariantProps<typeof variantesSelo> & {
    /** Ícone que acompanha a palavra: a cor nunca é a única pista. */
    icone?: LucideIcon
  }

export function Selo({ className, tom, icone: Icone, children, ...props }: SeloProps) {
  return (
    <span className={cn(variantesSelo({ tom }), className)} {...props}>
      {/* Etiqueta com um ponto da cor do status e a palavra; o ícone repetido poluía as tabelas. */}
      {void Icone}
      {children}
    </span>
  )
}
