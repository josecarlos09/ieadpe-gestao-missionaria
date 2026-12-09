import { cn } from '@/presentation/lib/cn'

/**
 * "Etapa 1 de 2 · Dados pessoais", com uma barrinha por etapa: quem preenche sabe onde está
 * e quanto falta. Só no celular, quando o formulário está em etapas.
 */
export function IndicadorEtapas({
  atual,
  total,
  titulo,
}: {
  atual: number
  total: number
  titulo: string
}) {
  return (
    // Dentro da superfície do formulário: o mesmo recuo lateral das seções.
    <div className="flex flex-col gap-2 px-5 pt-4">
      <p
        id="titulo-etapa"
        tabIndex={-1}
        aria-live="polite"
        className="text-sm font-semibold text-suave outline-none"
      >
        Etapa <span className="numeros">{atual + 1}</span> de{' '}
        <span className="numeros">{total}</span> ·{' '}
        <span className="text-texto-forte">{titulo}</span>
      </p>
      <div aria-hidden className="flex gap-1.5">
        {Array.from({ length: total }, (_, indice) => (
          <span
            key={indice}
            className={cn(
              'h-1.5 flex-1 rounded-full transition-colors duration-200',
              indice <= atual ? 'bg-acao' : 'bg-borda-forte',
            )}
          />
        ))}
      </div>
    </div>
  )
}
