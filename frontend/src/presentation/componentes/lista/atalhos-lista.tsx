import { cn } from '@/presentation/lib/cn'

export interface Atalho {
  /** Identificador do atalho (o "" é o "Todas", sem filtro). */
  valor: string
  rotulo: string
  /** Quantos itens o atalho traz; sem número enquanto a contagem não chega. */
  quantidade?: number
}

/**
 * Os recortes mais usados da lista, um toque cada: "A entregar 6", "Vencidas 1". Um só fica
 * marcado; os filtros raros continuam em "Mais filtros". No celular a faixa rola de lado.
 */
export function AtalhosLista({
  rotulo,
  atalhos,
  valor,
  aoEscolher,
  className,
}: {
  /** Nome do grupo para o leitor de tela (ex.: "Mostrar fichas"). */
  rotulo: string
  atalhos: readonly Atalho[]
  valor: string
  aoEscolher: (valor: string) => void
  className?: string
}) {
  return (
    <div
      role="group"
      aria-label={rotulo}
      className={cn(
        '-mx-4 mb-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0',
        className,
      )}
    >
      {atalhos.map((atalho) => {
        const ativo = atalho.valor === valor
        return (
          <button
            key={atalho.valor}
            type="button"
            aria-pressed={ativo}
            onClick={() => aoEscolher(atalho.valor)}
            className={cn(
              // Filtros rápidos: o ativo fica no azul original; os outros, brancos com borda leve.
              'inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full border py-1 pr-1.5 pl-3.5 text-sm font-semibold whitespace-nowrap transition-[background-color,border-color,color] duration-150 ease-saida select-none lg:min-h-9',
              atalho.quantidade === undefined && 'pr-3.5',
              ativo
                ? 'border-acao bg-acao text-white'
                : 'border-borda bg-superficie text-texto hover:border-borda-forte hover:bg-gelo',
            )}
          >
            {atalho.rotulo}
            {atalho.quantidade !== undefined && (
              <span
                className={cn(
                  'grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-xs font-semibold numeros',
                  ativo ? 'bg-white/15 text-white' : 'bg-gelo text-suave',
                )}
              >
                {atalho.quantidade}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
