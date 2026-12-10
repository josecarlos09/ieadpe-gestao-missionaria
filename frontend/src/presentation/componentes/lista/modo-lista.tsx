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
        'inline-flex shrink-0 gap-0.5 rounded-md border border-borda bg-superficie p-0.5 max-lg:hidden lg:mt-6',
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
            'inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[0.25rem] px-2.5 text-rotulo transition-[background-color,color] duration-150',
            modo === valor
              ? 'bg-acao-suave font-semibold text-tinta'
              : 'font-medium text-suave hover:bg-gelo hover:text-texto-forte',
          )}
        >
          <Icone className="size-4" aria-hidden />
          {rotulo}
        </button>
      ))}
    </div>
  )
}
