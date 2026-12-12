import type { ReactNode } from 'react'

import { cn } from '@/presentation/lib/cn'

/**
 * Esqueletos: a forma do que vai chegar, no lugar do "Carregando…". Quem está na rua, com
 * 4G instável, vê na hora que o toque funcionou e onde cada coisa vai aparecer.
 * Para leitores de tela, o conjunto anuncia "Carregando…" uma vez só.
 */
export function Esqueleto({ className }: { className?: string }) {
  return <span aria-hidden className={cn('block esqueleto rounded-md', className)} />
}

function Anuncio({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div role="status" className={className}>
      <span className="sr-only">Carregando…</span>
      {children}
    </div>
  )
}

/** Canhotos de venda (Fichas e Início): nome, cesta e data, selo e o carnê. */
export function EsqueletoCanhotos({
  quantidade = 3,
  className,
}: {
  quantidade?: number
  className?: string
}) {
  return (
    <Anuncio className={cn('flex flex-col gap-3', className)}>
      {Array.from({ length: quantidade }, (_, indice) => (
        <div
          key={indice}
          className="rounded-lg border border-borda bg-superficie p-4 shadow-cartao"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-2">
              <Esqueleto className="h-5 w-44" />
              <Esqueleto className="h-4 w-32" />
            </div>
            <Esqueleto className="h-6 w-24 rounded-full" />
          </div>
          <Esqueleto className="mt-5 h-4 w-full rounded-[5px]" />
          <div className="mt-2.5 flex justify-between">
            <Esqueleto className="h-4 w-24" />
            <Esqueleto className="h-4 w-20" />
          </div>
        </div>
      ))}
    </Anuncio>
  )
}

/** Cartões de lista no celular (clientes, cestas, contas, usuários): título, apoio e botões. */
export function EsqueletoCartoes({
  quantidade = 3,
  className,
}: {
  quantidade?: number
  className?: string
}) {
  return (
    <Anuncio className={cn('flex flex-col gap-3', className)}>
      {Array.from({ length: quantidade }, (_, indice) => (
        <div
          key={indice}
          className="rounded-lg border border-borda bg-superficie p-4 shadow-cartao"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-2">
              <Esqueleto className="h-5 w-40" />
              <Esqueleto className="h-4 w-28" />
            </div>
            <Esqueleto className="h-6 w-20 rounded-full" />
          </div>
          <div className="mt-4 flex gap-2">
            <Esqueleto className="h-11 flex-1 rounded-md" />
            <Esqueleto className="h-11 flex-1 rounded-md" />
          </div>
        </div>
      ))}
    </Anuncio>
  )
}

/** Linhas da tabela do computador enquanto a primeira página chega. */
export function EsqueletoLinhasTabela({
  colunas,
  linhas = 5,
}: {
  colunas: number
  linhas?: number
}) {
  return (
    <>
      {Array.from({ length: linhas }, (_, linha) => (
        <tr key={linha} aria-hidden className="border-b border-borda last:border-0">
          {Array.from({ length: colunas }, (_, coluna) => (
            <td key={coluna} className="px-5 py-4">
              <Esqueleto
                className={cn(
                  'h-4',
                  coluna === 0 ? 'w-40' : coluna === colunas - 1 ? 'ml-auto w-16' : 'w-24',
                )}
              />
            </td>
          ))}
        </tr>
      ))}
    </>
  )
}

/** Formulário de edição enquanto o registro chega: título e campos com rótulo. */
export function EsqueletoFormulario({ campos = 4 }: { campos?: number }) {
  return (
    <Anuncio className="flex max-w-4xl flex-col gap-4 lg:gap-6">
      <div className="flex flex-col gap-2 max-lg:hidden">
        <Esqueleto className="h-8 w-64" />
        <Esqueleto className="h-4 w-40" />
      </div>
      {/* A mesma folha do formulário: título da seção de um lado, campos do outro. */}
      <div className="grid gap-x-10 gap-y-5 rounded-xl border border-borda bg-superficie px-4 py-6 shadow-cartao sm:px-6 xl:grid-cols-[13rem_minmax(0,1fr)] xl:px-8">
        <div className="flex gap-3">
          <Esqueleto className="size-6 shrink-0 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Esqueleto className="h-5 w-32" />
            <Esqueleto className="h-4 w-40" />
          </div>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          {Array.from({ length: campos }, (_, indice) => (
            <div
              key={indice}
              className={cn('flex flex-col gap-1.5', indice === 0 && 'sm:col-span-2')}
            >
              <Esqueleto className="h-4 w-24" />
              <Esqueleto className="h-11 w-full rounded-md lg:h-9" />
            </div>
          ))}
        </div>
      </div>
    </Anuncio>
  )
}

/** Tela de detalhe (a ficha aberta por um link direto): título e dois cartões. */
export function EsqueletoDetalhe() {
  return (
    <Anuncio className="flex flex-col gap-4 lg:gap-6">
      <div className="flex flex-col gap-2">
        <Esqueleto className="h-8 w-56" />
        <Esqueleto className="h-4 w-44" />
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-6">
        <div className="flex flex-col gap-4 rounded-lg border border-borda bg-superficie p-5 shadow-cartao lg:p-6">
          <Esqueleto className="h-5 w-28" />
          <Esqueleto className="h-4 w-full rounded-[5px]" />
          <div className="flex justify-between">
            <Esqueleto className="h-6 w-28" />
            <Esqueleto className="h-6 w-24" />
          </div>
          <Esqueleto className="h-11 w-full rounded-md lg:w-48" />
        </div>
        <div className="flex flex-col gap-3 rounded-lg border border-borda bg-superficie p-5 shadow-cartao lg:p-6">
          <Esqueleto className="h-5 w-24" />
          <Esqueleto className="h-6 w-28 rounded-full" />
          <Esqueleto className="h-11 w-full rounded-md" />
        </div>
      </div>
    </Anuncio>
  )
}
