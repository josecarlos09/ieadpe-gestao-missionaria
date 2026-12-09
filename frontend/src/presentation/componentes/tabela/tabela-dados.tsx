import { type ColumnDef, type RowData, useTable } from '@tanstack/react-table'
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react'
import type { MouseEvent, ReactNode } from 'react'
import { useNavigate } from 'react-router'

import type { DirecaoOrdenacao } from '@/domain/paginacao'
import { cn } from '@/presentation/lib/cn'

import { EsqueletoLinhasTabela } from '../ui/esqueleto'
import { EstadoVazio } from '../ui/estado-vazio'

import { type RecursosTabela, recursosTabela } from './recursos-tabela'

/** Ordem pedida à API, ligada às colunas da tabela. */
export interface OrdenacaoTabela<Campo extends string = string> {
  /** Id da coluna → campo que a API ordena. Coluna fora daqui não ordena. */
  colunas: Partial<Record<string, Campo>>
  campo?: Campo
  direcao?: DirecaoOrdenacao
  aoOrdenar: (campo: Campo) => void
}

interface TabelaDadosProps<T extends RowData, Campo extends string> {
  // O TanStack Table tipa colunas heterogêneas com "any" no valor da célula.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  colunas: ColumnDef<RecursosTabela, T, any>[]
  dados: T[]
  /** Identificador estável da linha (ex.: o id do registro). */
  idDaLinha: (item: T) => string
  /**
   * Para onde a linha leva (detalhe ou edição). A linha inteira vira alvo do mouse; pelo
   * teclado, o caminho continua sendo o link da primeira coluna ou o menu da linha.
   */
  linkDaLinha?: (item: T) => string | undefined
  ordenacao?: OrdenacaoTabela<Campo>
  /** Uma frase vira um EstadoVazio sem moldura; para ícone e ação, passe o EstadoVazio pronto. */
  vazio?: ReactNode
  carregando?: boolean
  className?: string
  /**
   * Ids das colunas alinhadas à direita (valores em reais, quantidades). A coluna de ações
   * ("acoes") já vem à direita (padrão de ERP, 27/11/2026).
   */
  alinharDireita?: readonly string[]
}

/** O que, dentro da linha, tem clique próprio e não deve abrir a linha. */
const INTERATIVO = 'a, button, input, select, textarea, label, [data-sem-clique-da-linha]'

/**
 * Tabela para telas largas (no celular, as telas usam lista de cartões no lugar).
 * Cabeçalho gruda no topo ao rolar; os cabeçalhos que a API ordena viram botões com seta.
 */
export function TabelaDados<T extends RowData, Campo extends string = string>({
  colunas,
  dados,
  idDaLinha,
  linkDaLinha,
  ordenacao,
  vazio = 'Nenhum registro encontrado.',
  carregando = false,
  className,
  alinharDireita = [],
}: TabelaDadosProps<T, Campo>) {
  const aDireita = (id: string) => id === 'acoes' || alinharDireita.includes(id)
  const navegar = useNavigate()
  const tabela = useTable({
    features: recursosTabela,
    columns: colunas,
    data: dados,
    getRowId: (item) => idDaLinha(item),
  })
  const linhas = tabela.getRowModel().rows

  function abrirLinha(evento: MouseEvent<HTMLTableRowElement>, destino: string | undefined) {
    if (!destino) return
    if ((evento.target as HTMLElement).closest(INTERATIVO)) return
    // Quem arrastou para copiar um texto da linha não quer sair da tela.
    if (window.getSelection()?.toString()) return
    if (evento.ctrlKey || evento.metaKey) {
      window.open(destino, '_blank', 'noopener')
      return
    }
    void navegar(destino, { viewTransition: true })
  }

  return (
    <div
      className={cn(
        // Até 1280px a tabela pode não caber ao lado da barra lateral: rola de lado (e o
        // cabeçalho não gruda). Daí em diante as colunas cabem, e "clip" deixa o cabeçalho
        // grudar no topo da página, coisa que um contêiner que rola impediria.
        'relative overflow-x-auto rounded-xl border border-borda/80 bg-superficie shadow-cartao xl:overflow-x-clip',
        className,
      )}
      aria-busy={carregando}
    >
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-suave">
          {tabela.getHeaderGroups().map((grupo) => (
            <tr key={grupo.id}>
              {grupo.headers.map((cabecalho) => {
                const campo = ordenacao?.colunas[cabecalho.column.id]
                const ativa = campo !== undefined && ordenacao?.campo === campo
                const direcao = ativa ? ordenacao?.direcao : undefined
                const conteudo = cabecalho.isPlaceholder ? null : (
                  <tabela.FlexRender header={cabecalho} />
                )
                return (
                  <th
                    key={cabecalho.id}
                    scope="col"
                    aria-sort={
                      direcao === 'asc'
                        ? 'ascending'
                        : direcao === 'desc'
                          ? 'descending'
                          : undefined
                    }
                    className={cn(
                      'z-10 h-11 border-b border-borda bg-superficie px-4 py-0 font-semibold tracking-wide whitespace-nowrap uppercase first:rounded-tl-xl last:rounded-tr-xl xl:sticky xl:top-16',
                      aDireita(cabecalho.column.id) && 'text-right',
                    )}
                  >
                    {campo && ordenacao ? (
                      <button
                        type="button"
                        onClick={() => ordenacao.aoOrdenar(campo)}
                        className={cn(
                          '-mx-2 inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 uppercase transition-colors duration-150 hover:bg-gelo hover:text-texto-forte',
                          ativa && 'text-texto-forte',
                        )}
                      >
                        {conteudo}
                        {direcao === 'asc' ? (
                          <ArrowUp className="size-3.5" aria-hidden />
                        ) : direcao === 'desc' ? (
                          <ArrowDown className="size-3.5" aria-hidden />
                        ) : (
                          <ChevronsUpDown className="size-3.5 opacity-60" aria-hidden />
                        )}
                      </button>
                    ) : (
                      conteudo
                    )}
                  </th>
                )
              })}
            </tr>
          ))}
        </thead>
        <tbody
          // Trocar o esqueleto pelas linhas monta outro corpo, que aparece suave (animar-aparecer).
          key={linhas.length === 0 && carregando ? 'esqueleto' : 'linhas'}
          className={cn(
            'animar-aparecer transition-opacity',
            carregando && linhas.length > 0 && 'opacity-55',
          )}
        >
          {linhas.length === 0 && carregando ? (
            <EsqueletoLinhasTabela colunas={colunas.length} />
          ) : linhas.length === 0 ? (
            <tr>
              <td colSpan={colunas.length} className="px-4 py-12">
                {typeof vazio === 'string' ? <EstadoVazio titulo={vazio} embutido /> : vazio}
              </td>
            </tr>
          ) : (
            linhas.map((linha) => {
              const destino = linkDaLinha?.(linha.original)
              return (
                <tr
                  key={linha.id}
                  onClick={destino ? (evento) => abrirLinha(evento, destino) : undefined}
                  className={cn(
                    'border-b border-borda/70 transition-colors duration-150 last:border-0 hover:bg-acao-suave/40',
                    destino && 'cursor-pointer',
                  )}
                >
                  {linha.getAllCells().map((celula) => (
                    <td
                      key={celula.id}
                      className={cn(
                        'h-13 px-4 py-2 align-middle',
                        aDireita(celula.column.id) && 'text-right [&>div]:flex [&>div]:justify-end',
                      )}
                    >
                      <tabela.FlexRender cell={celula} />
                    </td>
                  ))}
                </tr>
              )
            })
          )}
        </tbody>
      </table>
    </div>
  )
}
