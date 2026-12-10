import { cn } from '@/presentation/lib/cn'

const FORMATO_REAL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

const TAMANHOS = {
  pequeno: 'text-corpo lg:text-sm',
  medio: 'text-base',
  grande: 'text-2xl leading-none',
  /** O número principal do painel. */
  destaque: 'text-[2rem] leading-none tracking-[-0.02em] lg:text-[2.25rem]',
} as const

interface DinheiroProps {
  valor: number
  tamanho?: keyof typeof TAMANHOS
  className?: string
}

/**
 * Valor em reais como texto único ("R$ 1.234,56"), no padrão de sistema financeiro (27/11/2026):
 * mesmo peso e cor para moeda, inteiro e centavos, números tabulares para alinhar em colunas.
 */
export function Dinheiro({ valor, tamanho = 'medio', className }: DinheiroProps) {
  const texto = FORMATO_REAL.format(valor)
    .replace(/\u00a0/g, ' ')
    .replace('-', '−')
  return (
    <span
      className={cn(
        'inline-block font-semibold whitespace-nowrap text-texto-forte numeros',
        TAMANHOS[tamanho],
        className,
      )}
    >
      {texto}
    </span>
  )
}
