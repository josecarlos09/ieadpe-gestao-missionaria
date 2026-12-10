import type { ReactNode } from 'react'

import { cn } from '@/presentation/lib/cn'

/**
 * Cabeçalho da tela. No celular o título já aparece no cabeçalho em tinta, então aqui ele fica
 * só para leitores de tela; a ação principal vira um botão largo, ao alcance do polegar.
 * Do tablet em diante (md), título visível e ações com a largura natural, à direita.
 */
export function CabecalhoPagina({
  titulo,
  descricao,
  acoes,
  tituloVisivelNoCelular = false,
  sobreMarinho = false,
}: {
  titulo: string
  descricao?: string
  acoes?: ReactNode
  /** Para telas cujo título não é o mesmo do cabeçalho (ex.: "Olá, Maria" no Início). */
  tituloVisivelNoCelular?: boolean
  /** Dentro de uma faixa marinho (o topo do Início): título branco, apoio em prata. */
  sobreMarinho?: boolean
}) {
  return (
    <header className="mb-4 flex flex-col gap-3 border-b border-borda pb-4 md:mb-5 md:flex-row md:items-center md:justify-between">
      <div className={cn(!descricao && !tituloVisivelNoCelular && 'max-md:sr-only')}>
        <h1
          className={cn(
            'font-titulo text-titulo leading-tight font-semibold tracking-titulo md:text-titulo-grande',
            sobreMarinho ? 'text-white' : 'text-texto-forte',
            !tituloVisivelNoCelular && 'max-md:sr-only',
          )}
        >
          {titulo}
        </h1>
        {descricao && (
          <p className={cn('text-sm md:mt-0.5', sobreMarinho ? 'text-prata' : 'text-suave')}>
            {descricao}
          </p>
        )}
      </div>
      {acoes && <div className="flex flex-wrap gap-2 max-md:[&>*]:flex-1">{acoes}</div>}
    </header>
  )
}
