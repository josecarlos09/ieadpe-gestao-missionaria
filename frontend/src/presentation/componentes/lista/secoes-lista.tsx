import { type ReactNode, useId } from 'react'

import { cn } from '@/presentation/lib/cn'
import { formatarQuantidade } from '@/presentation/lib/formatadores'

/**
 * Padrão das telas de cadastro com listagem (Agentes, Talões): o título da tela com a ação principal, a
 * consulta numa seção própria e, abaixo, a listagem em outra. As duas se separam pelo espaço entre elas,
 * sem caixas dentro de caixas.
 */
export function CabecalhoLista({ titulo, acao }: { titulo: string; acao?: ReactNode }) {
  return (
    <header className="mb-4 flex items-center justify-between gap-4 md:mb-5">
      {/* No celular o título já está na barra de cima: aqui fica só para o leitor de tela. */}
      <h1 className="font-titulo text-titulo leading-tight font-semibold tracking-titulo text-texto-forte max-md:sr-only md:text-titulo-grande">
        {titulo}
      </h1>
      {acao && <div className="shrink-0 max-md:w-full max-md:[&>*]:w-full">{acao}</div>}
    </header>
  )
}

/** A. Consulta: pesquisa e filtros, com título discreto. */
export function SecaoConsulta({ titulo, children }: { titulo: string; children: ReactNode }) {
  const id = useId()
  return (
    <section
      aria-labelledby={id}
      className="mb-5 rounded-xl border border-borda bg-superficie px-4 pt-3.5 pb-1 lg:px-5 [&_form]:mb-3"
    >
      <h2 id={id} className="mb-2.5 text-sm font-semibold text-texto-forte">
        {titulo}
      </h2>
      {children}
    </section>
  )
}

/**
 * B. Listagem: título, quantidade de registros e o que mais couber à direita (o "Lista | Tabela"); depois
 * os dados e o rodapé (paginação), sem linhas separando as partes.
 */
export function SecaoListagem({
  titulo,
  total,
  totalLimitado = false,
  acessorio,
  rodape,
  children,
}: {
  titulo: string
  /** Quantos registros a consulta achou; indefinido enquanto carrega. */
  total?: number
  /** A contagem parou no teto (ex.: histórico): o total é "mais de N". */
  totalLimitado?: boolean
  acessorio?: ReactNode
  rodape?: ReactNode
  children: ReactNode
}) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="rounded-xl border border-borda bg-superficie">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 lg:px-5">
        <div className="flex items-baseline gap-2.5">
          <h2 id={id} className="text-base font-semibold text-texto-forte">
            {titulo}
          </h2>
          <p className="text-sm text-suave numeros" aria-live="polite">
            {total === undefined
              ? 'carregando…'
              : totalLimitado
                ? `mais de ${formatarQuantidade(total)} registros`
                : `${formatarQuantidade(total)} ${total === 1 ? 'registro' : 'registros'}`}
          </p>
        </div>
        {acessorio}
      </div>
      {children}
      {rodape && <div className={cn('px-4 py-3 lg:px-5 [&>nav]:mt-0')}>{rodape}</div>}
    </section>
  )
}
