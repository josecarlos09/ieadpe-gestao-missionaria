import { ChevronLeft, ChevronRight } from 'lucide-react'

import type { Pagina } from '@/domain/paginacao'

import { Botao } from '../ui/botao'
import { Selecao } from '../ui/campos'

// A API devolve no máximo 20 por página (PAGINACAO_MAX_ITENS); oferecer mais seria enganoso.
const TAMANHOS = [10, 20] as const

interface PaginadorProps {
  pagina: Pick<Pagina<unknown>, 'numero' | 'tamanho' | 'totalItens' | 'totalPaginas'>
  aoMudarPagina: (pagina: number) => void
  aoMudarTamanho: (tamanho: number) => void
}

/**
 * Rodapé de toda lista: sempre diz o que está à vista ("1–10 de 42"), mesmo com uma página só,
 * para ninguém achar que a lista acabou. Anterior/Próxima só aparecem quando há mais páginas.
 */
export function Paginador({ pagina, aoMudarPagina, aoMudarTamanho }: PaginadorProps) {
  const { numero, tamanho, totalItens, totalPaginas } = pagina
  const ultima = Math.max(totalPaginas - 1, 0)
  if (totalItens === 0) return null
  const inicio = numero * tamanho + 1
  const fim = Math.min((numero + 1) * tamanho, totalItens)
  const variasPaginas = totalPaginas > 1

  return (
    <nav
      aria-label="Paginação"
      className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-suave"
    >
      <span className="numeros">
        <span className="font-medium text-texto">
          {inicio === fim ? inicio : `${inicio}–${fim}`}
        </span>{' '}
        de {totalItens}
      </span>
      <div className="flex items-center gap-2 max-lg:w-full max-lg:justify-between">
        <label className="hidden items-center gap-2 lg:flex">
          Por página
          <Selecao
            className="h-9 w-[5.5rem] pr-8 lg:h-9"
            value={tamanho}
            onChange={(evento) => aoMudarTamanho(Number(evento.target.value))}
          >
            {TAMANHOS.map((opcao) => (
              <option key={opcao} value={opcao}>
                {opcao}
              </option>
            ))}
          </Selecao>
        </label>
        {variasPaginas && (
          <>
            <Botao
              variante="contorno"
              className="px-3"
              disabled={numero <= 0}
              onClick={() => aoMudarPagina(numero - 1)}
            >
              <ChevronLeft aria-hidden /> Anterior
            </Botao>
            <span className="min-w-24 text-center numeros">
              Página {numero + 1} de {totalPaginas}
            </span>
            <Botao
              variante="contorno"
              className="px-3"
              disabled={numero >= ultima}
              onClick={() => aoMudarPagina(numero + 1)}
            >
              Próxima <ChevronRight aria-hidden />
            </Botao>
          </>
        )}
      </div>
    </nav>
  )
}
