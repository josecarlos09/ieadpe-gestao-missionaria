import type { UseQueryResult } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, CircleCheck, Search } from 'lucide-react'
import { type ReactNode, useEffect, useId, useState } from 'react'

import type { Pagina } from '@/domain/paginacao'
import { Botao } from '@/presentation/componentes/ui/botao'
import { CampoTexto, Rotulo } from '@/presentation/componentes/ui/campos'
import { Esqueleto } from '@/presentation/componentes/ui/esqueleto'
import { cn } from '@/presentation/lib/cn'
import { mensagemDoErro } from '@/presentation/lib/erros'

/** Máximo de registros por página nas seleções (cliente, cesta, vendedor). */
export const TAMANHO_PAGINA_SELECAO = 10

interface SeletorPaginadoProps<T, E = T> {
  /** Consulta paginada na API (hook): recebe o termo digitado e a página (começa em 0). */
  useConsulta: (termo: string, pagina: number) => UseQueryResult<Pagina<T>>
  rotulo: string
  placeholder?: string
  escolhido: E | undefined
  aoEscolher: (item: T | undefined) => void
  idDoItem: (item: T) => string
  /** Conteúdo de cada opção (nome em destaque e detalhes). */
  renderizarItem: (item: T) => ReactNode
  /** Por que a opção não pode ser escolhida (ex.: "sem estoque"); vazio = pode. */
  motivoBloqueio?: (item: T) => string | undefined
  /** O escolhido, no lugar da busca. */
  renderizarEscolhido: (item: E) => ReactNode
  /** Texto da lista vazia. */
  vazio: (termo: string) => string
  erro?: string
  /** Filtros extras ao lado da busca (ex.: perfil do usuário). */
  extras?: ReactNode
  /** Ações abaixo da lista (ex.: cadastrar cliente novo). */
  rodape?: (termo: string, vazio: boolean) => ReactNode
  /** Esconde o "Trocar" (escolha travada). */
  travado?: boolean
  /**
   * Quantos caracteres esperar antes de mostrar resultados (0 = lista desde o início). Com ele,
   * a seleção abre só com a busca e a dica, sem despejar registros (a consulta do chamador
   * também deve esperar).
   */
  minimoParaBuscar?: number
  /** O que dizer antes da primeira busca. */
  dicaInicial?: string
}

/**
 * Seleção com busca e paginação feita pela API: nunca carrega tudo de uma vez.
 * A busca espera a pessoa parar de digitar, volta para a primeira página e é mantida
 * enquanto se navega entre as páginas.
 */
export function SeletorPaginado<T, E = T>({
  useConsulta,
  rotulo,
  placeholder,
  escolhido,
  aoEscolher,
  idDoItem,
  renderizarItem,
  motivoBloqueio,
  renderizarEscolhido,
  vazio,
  erro,
  extras,
  rodape,
  travado = false,
  minimoParaBuscar = 0,
  dicaInicial,
}: SeletorPaginadoProps<T, E>) {
  const id = useId()
  const [busca, setBusca] = useState('')
  const termo = useTermoComPausa(busca)
  const [paginaDoTermo, setPaginaDoTermo] = useState({ termo, pagina: 0 })
  const pagina = paginaDoTermo.termo === termo ? paginaDoTermo.pagina : 0
  const consulta = useConsulta(termo, pagina)

  if (escolhido) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-acao/25 bg-acao-suave px-4 py-3">
        <CircleCheck className="size-5 shrink-0 text-acao" aria-hidden strokeWidth={2.2} />
        <div className="min-w-0 flex-1">{renderizarEscolhido(escolhido)}</div>
        {!travado && (
          <Botao variante="contorno" tamanho="pequeno" onClick={() => aoEscolher(undefined)}>
            Trocar
          </Botao>
        )}
      </div>
    )
  }

  const itens = consulta.data?.itens ?? []
  const total = consulta.data?.totalItens ?? 0
  const totalPaginas = consulta.data?.totalPaginas ?? 0
  const idMensagem = `${id}-mensagem`
  const irPara = (numero: number) => setPaginaDoTermo({ termo, pagina: numero })

  return (
    <div className="flex flex-col gap-1.5">
      <Rotulo htmlFor={id}>{rotulo}</Rotulo>
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4.5 -translate-y-1/2 text-aco lg:size-4"
            aria-hidden
          />
          <CampoTexto
            id={id}
            type="search"
            value={busca}
            placeholder={placeholder}
            onChange={(evento) => setBusca(evento.target.value)}
            onKeyDown={(evento) => {
              // Enter na busca não envia o formulário em volta.
              if (evento.key === 'Enter') evento.preventDefault()
            }}
            aria-invalid={Boolean(erro)}
            aria-describedby={erro ? idMensagem : undefined}
            aria-controls={`${id}-opcoes`}
            autoComplete="off"
            className="pl-10 lg:pl-9"
          />
        </div>
        {extras}
      </div>
      {erro && (
        <p id={idMensagem} className="text-sm font-medium text-perigo">
          {erro}
        </p>
      )}

      <div id={`${id}-opcoes`} aria-live="polite" className="mt-1">
        {termo.trim().length < minimoParaBuscar ? (
          <p className="flex items-center gap-2 px-1 py-1 text-sm text-suave">
            <Search className="size-4 shrink-0 text-aco" aria-hidden />
            {dicaInicial ?? `Digite pelo menos ${minimoParaBuscar} letras para buscar.`}
          </p>
        ) : consulta.isError ? (
          <p className="text-sm text-perigo">{mensagemDoErro(consulta.error)}</p>
        ) : consulta.isPending ? (
          <div className="flex flex-col gap-2" aria-label="Carregando">
            {[0, 1, 2].map((linha) => (
              <Esqueleto key={linha} className="h-10 w-full" />
            ))}
          </div>
        ) : itens.length === 0 ? (
          <p className="rounded-xl border border-dashed border-borda-forte px-3.5 py-4 text-sm text-suave">
            {consulta.isFetching ? 'Procurando…' : vazio(termo)}
          </p>
        ) : (
          <>
            <ul
              aria-label="Resultados"
              aria-busy={consulta.isFetching}
              className={cn(
                // Lista compacta: até ~5 linhas visíveis, o resto rola dentro dela (a página não cresce).
                'flex max-h-[19rem] flex-col divide-y divide-borda overflow-y-auto overscroll-contain rounded-xl border border-borda bg-superficie shadow-cartao transition-opacity',
                consulta.isFetching && 'opacity-55',
              )}
            >
              {itens.map((item) => {
                const bloqueio = motivoBloqueio?.(item)
                return (
                  <li key={idDoItem(item)}>
                    <button
                      type="button"
                      disabled={Boolean(bloqueio)}
                      onClick={() => aoEscolher(item)}
                      className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-2 text-left text-sm transition-colors duration-150 hover:bg-acao-suave/50 disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:bg-transparent lg:min-h-11"
                    >
                      <span className="min-w-0 flex-1">{renderizarItem(item)}</span>
                      {bloqueio && (
                        <span className="shrink-0 text-xs font-semibold text-suave">
                          {bloqueio}
                        </span>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
            <nav
              aria-label="Páginas da seleção"
              className="mt-2 flex items-center justify-between gap-2 text-sm text-suave"
            >
              <span className="numeros">
                {total} {total === 1 ? 'encontrado' : 'encontrados'}
              </span>
              {totalPaginas > 1 && (
                <div className="flex items-center gap-1">
                  <Botao
                    variante="fantasma"
                    tamanho="pequeno"
                    aria-label="Página anterior"
                    disabled={pagina <= 0 || consulta.isFetching}
                    onClick={() => irPara(pagina - 1)}
                  >
                    <ChevronLeft aria-hidden />
                  </Botao>
                  <span className="min-w-14 text-center font-medium text-texto numeros">
                    {pagina + 1} de {totalPaginas}
                  </span>
                  <Botao
                    variante="fantasma"
                    tamanho="pequeno"
                    aria-label="Próxima página"
                    disabled={pagina >= totalPaginas - 1 || consulta.isFetching}
                    onClick={() => irPara(pagina + 1)}
                  >
                    <ChevronRight aria-hidden />
                  </Botao>
                </div>
              )}
            </nav>
          </>
        )}
      </div>
      {rodape?.(termo, !consulta.isPending && itens.length === 0)}
    </div>
  )
}

/** Espera a pessoa parar de digitar antes de buscar, para não consultar a cada letra. */
function useTermoComPausa(texto: string, espera = 300): string {
  const [termo, setTermo] = useState(texto.trim())
  useEffect(() => {
    const temporizador = setTimeout(() => setTermo(texto.trim()), espera)
    return () => clearTimeout(temporizador)
  }, [texto, espera])
  return termo
}
