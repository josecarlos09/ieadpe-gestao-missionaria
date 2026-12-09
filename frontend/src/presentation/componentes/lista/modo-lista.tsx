import { LayoutList, Table2 } from 'lucide-react'

import { cn } from '@/presentation/lib/cn'

import type { ModoLista } from './use-modo-lista'

/** O par de botões "Lista | Tabela", só no computador (no celular a tabela não cabe). */
export function AlternarModoLista({
  modo,
  aoEscolher,
  className,
}: {
  modo: ModoLista
  aoEscolher: (modo: ModoLista) => void
  className?: string
}) {
  const opcoes = [
    { valor: 'lista', rotulo: 'Lista', Icone: LayoutList },
    { valor: 'tabela', rotulo: 'Tabela', Icone: Table2 },
  ] as const
  return (
    <div
      role="group"
      aria-label="Mostrar como"
      className={cn(
        // Ao lado da busca, na altura do campo (o rótulo do campo fica acima dele).
        'inline-flex shrink-0 gap-1 rounded-xl bg-gelo p-1 ring-1 ring-borda/70 ring-inset max-lg:hidden lg:mt-6',
        className,
      )}
    >
      {opcoes.map(({ valor, rotulo, Icone }) => (
        <button
          key={valor}
          type="button"
          aria-pressed={modo === valor}
          onClick={() => aoEscolher(valor)}
          className={cn(
            'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition-[background-color,color,box-shadow] duration-150',
            modo === valor
              ? 'bg-superficie text-texto-forte shadow-[0_1px_3px_rgb(10_26_64/0.1)]'
              : 'text-suave hover:text-texto-forte',
          )}
        >
          <Icone className="size-4" aria-hidden />
          {rotulo}
        </button>
      ))}
    </div>
  )
}
