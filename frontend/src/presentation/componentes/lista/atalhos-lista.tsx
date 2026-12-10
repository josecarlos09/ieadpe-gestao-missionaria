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
        // Controle segmentado: um contorno só, as opções coladas, a escolhida em azul-claro.
        'mb-4 flex max-w-full [scrollbar-width:none] gap-0.5 self-start overflow-x-auto rounded-md border border-borda bg-superficie p-0.5 lg:w-fit',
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
              'inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-2 rounded-[0.25rem] py-1 pr-1.5 pl-3 text-sm whitespace-nowrap transition-[background-color,color] duration-150 ease-saida select-none lg:min-h-8',
              atalho.quantidade === undefined && 'pr-3',
              ativo
                ? 'bg-acao-suave font-semibold text-tinta'
                : 'font-medium text-suave hover:bg-gelo hover:text-texto-forte',
            )}
          >
            {atalho.rotulo}
            {atalho.quantidade !== undefined && (
              <span
                className={cn(
                  'grid h-5 min-w-5 place-items-center rounded-sm px-1.5 text-xs font-semibold numeros',
                  ativo ? 'bg-superficie text-tinta' : 'bg-gelo text-suave',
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
