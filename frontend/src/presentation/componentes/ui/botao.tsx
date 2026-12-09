import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'

import { cn } from '@/presentation/lib/cn'

/**
 * Alvos de toque de 44px no celular (48px no tamanho "grande"); um pouco mais baixos no computador.
 * Ícone dentro do botão nunca substitui o texto, exceto no tamanho "icone", que exige aria-label.
 */
const variantesBotao = cva(
  'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg font-semibold whitespace-nowrap transition-[background-color,color,box-shadow,border-color] duration-150 ease-saida select-none disabled:pointer-events-none disabled:opacity-45 [&_svg]:shrink-0',
  {
    variants: {
      variante: {
        primario:
          'bg-acao text-white shadow-[0_1px_2px_rgb(10_26_64/0.18)] hover:bg-acao-forte hover:shadow-[0_4px_12px_-2px_rgb(10_26_64/0.3)]',
        secundario: 'bg-acao-suave text-acao hover:bg-acao-suave-hover',
        /** O principal sobre a moldura marinho (faixa do Início, login escuro): branco. */
        'sobre-marinho': 'bg-white text-tinta hover:bg-acao-suave',
        /** O mesmo, com o nome usado nas telas da integração (login). */
        claro: 'bg-white text-tinta hover:bg-acao-suave',
        contorno:
          'border border-borda-forte bg-superficie text-texto-forte hover:border-borda-campo hover:bg-gelo',
        fantasma: 'text-texto hover:bg-gelo',
        /** Só para confirmar o que não tem volta (folha de confirmação). */
        perigo: 'bg-perigo text-white hover:bg-perigo-forte',
        'perigo-contorno':
          'border border-perigo/35 bg-superficie text-perigo hover:bg-perigo-fundo',
      },
      tamanho: {
        // 44px de toque no celular; no computador, 40px (padrão) e 36px (pequeno).
        padrao: 'h-11 px-4 text-corpo lg:h-10 lg:px-4 lg:text-sm [&_svg]:size-4.5',
        pequeno: 'h-11 px-3 text-sm lg:h-9 lg:px-3 [&_svg]:size-4',
        grande: 'h-12 px-5 text-base lg:h-11 lg:text-corpo [&_svg]:size-5',
        icone: 'size-11 lg:size-10 [&_svg]:size-4.5',
      },
      largo: { true: 'w-full' },
    },
    defaultVariants: { variante: 'primario', tamanho: 'padrao' },
  },
)

export type BotaoProps = ComponentProps<'button'> &
  VariantProps<typeof variantesBotao> & {
    /** Renderiza o filho (ex.: um <Link>) com a aparência de botão. */
    comoFilho?: boolean
  }

export function Botao({
  className,
  variante,
  tamanho,
  largo,
  comoFilho = false,
  type,
  ...props
}: BotaoProps) {
  const Componente = comoFilho ? Slot : 'button'
  return (
    <Componente
      type={comoFilho ? undefined : (type ?? 'button')}
      className={cn(variantesBotao({ variante, tamanho, largo }), className)}
      {...props}
    />
  )
}
