import { type ComponentProps, type ReactNode, useId } from 'react'

import { CabecalhoPagina } from '@/presentation/componentes/cabecalho-pagina'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { MarcaObrigatorio } from '@/presentation/componentes/ui/campos'
import { cn } from '@/presentation/lib/cn'

/**
 * Esqueleto dos cadastros, no mesmo visual das outras telas (revisto em 11/12/2026, a pedido: o
 * painel marinho com a marca não combinava com o resto do sistema).
 *
 * - O cabeçalho de sempre (`CabecalhoPagina`): título e frase, com a linha embaixo.
 * - O formulário: um cartão branco, como os das listas e dos detalhes, com as seções separadas por
 *   um fio. No pé, a barra de ações grudada no fim da tela enquanto o formulário rola
 *   ("Campos obrigatórios" à esquerda, o botão principal e o Cancelar à direita).
 * - Ao lado (computador, a partir de lg): uma coluna estreita com a `ilustracao` e os cartões do
 *   `resumo` ("Como está agora", "Conferência", "Como usar"), parada perto do topo. No celular some.
 * - `semPainel`: o formulário sem a coluna do lado; `abaixo` entra sob ele (ex.: a arte IDE em Áreas).
 *
 * Os botões existem uma vez só. Passe em `acoes` o botão `type="submit"` e depois o Cancelar,
 * nessa ordem: é a ordem do Tab; a barra os mostra invertidos, com o principal na ponta.
 *
 * O erro de gravação (`erro`) aparece uma vez só, na própria barra, acima dos botões.
 */
export function LayoutFormulario({
  titulo,
  descricao,
  children,
  resumo,
  ilustracao,
  semPainel = false,
  abaixo,
  acoes,
  erro,
}: {
  /** O título da tela (ex.: "Novo agente missionário"). */
  titulo: string
  /** Uma frase sobre a tela, ou o nome do registro na edição. */
  descricao?: string
  /** As seções do formulário (`SecaoFormulario`), na ordem em que se preenche. */
  children: ReactNode
  /** Cartões de contexto na coluna do lado (ex.: `CartaoResumo`). */
  resumo?: ReactNode
  /** Imagem na coluna do lado, acima do resumo. */
  ilustracao?: ReactNode
  /** Sem a coluna do lado: o formulário ocupa a largura toda. */
  semPainel?: boolean
  /** O que vem embaixo do formulário (só com `semPainel`). */
  abaixo?: ReactNode
  /** O botão de enviar e o Cancelar, nessa ordem. */
  acoes: ReactNode
  /** O erro ao gravar (ex.: `salvar.error`, ou um texto); vira o aviso junto das ações, com os detalhes da API. */
  erro?: unknown
}) {
  const temLado = !semPainel && (resumo != null || ilustracao != null)
  return (
    <>
      <CabecalhoPagina titulo={titulo} descricao={descricao} />
      <div
        className={cn(
          'flex max-w-[75rem] flex-col gap-4 lg:gap-6',
          temLado &&
            'lg:grid lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_21rem]',
          !temLado && !semPainel && 'max-w-4xl',
        )}
      >
        {/* overflow-clip (e não hidden): arredonda os cantos sem impedir a barra de grudar. */}
        <div className="min-w-0 overflow-clip rounded-xl border border-borda bg-superficie shadow-cartao">
          {/* Avisos soltos (rascunho, por exemplo) viram uma faixa do cartão, sem caixa própria. */}
          <div className="divide-y divide-borda [&>:not(section)]:rounded-none [&>:not(section)]:border-0 [&>:not(section)]:px-4 lg:[&>:not(section)]:px-6">
            {children}
          </div>
          <div className="sticky bottom-(--folga-inferior) z-10 flex flex-col gap-3 border-t border-borda bg-gelo/95 px-4 py-3 backdrop-blur lg:bottom-0 lg:px-6">
            {typeof erro === 'string' ? (
              <AvisoErro>{erro}</AvisoErro>
            ) : (
              erro != null && <AvisoErro erro={erro} />
            )}
            <div className="flex items-center gap-4">
              <p className="text-rotulo text-suave max-md:hidden">
                <MarcaObrigatorio /> Campos obrigatórios
              </p>
              <div className="flex flex-1 flex-row-reverse gap-2 max-md:*:flex-1 md:justify-start md:*:min-w-32 max-md:[&>[type=submit]]:flex-[2]">
                {acoes}
              </div>
            </div>
          </div>
        </div>

        {temLado && (
          <aside className="flex flex-col gap-4 max-lg:hidden lg:sticky lg:top-24">
            {ilustracao}
            {resumo}
          </aside>
        )}
        {semPainel && abaixo}
      </div>
    </>
  )
}

/**
 * Uma seção do cadastro: o título forte e uma linha curta explicando o que se preenche ali, e os
 * campos embaixo, como os cartões das outras telas. `colunas={2}` põe os campos em duas colunas a
 * partir de sm; use `className="sm:col-span-2"` num campo para ocupar a linha toda.
 */
export function SecaoFormulario({
  titulo,
  descricao,
  colunas = 1,
  idTitulo: idPedido,
  className,
  children,
  ...props
}: Omit<ComponentProps<'section'>, 'title'> & {
  titulo: ReactNode
  descricao?: ReactNode
  colunas?: 1 | 2
  /** Id do título, quando um grupo de dentro precisa citá-lo (ex.: `aria-labelledby` de um fieldset). */
  idTitulo?: string
}) {
  const idGerado = useId()
  const idTitulo = idPedido ?? idGerado
  return (
    <section aria-labelledby={idTitulo} className="flex flex-col gap-4 p-4 lg:p-6" {...props}>
      <header className="min-w-0">
        <h2
          id={idTitulo}
          className="font-titulo text-base leading-tight font-semibold text-texto-forte"
        >
          {titulo}
        </h2>
        {descricao && <p className="mt-1 text-sm text-suave">{descricao}</p>}
      </header>
      <div
        className={cn(
          'grid min-w-0 content-start gap-x-4 gap-y-4',
          colunas === 2 && 'sm:grid-cols-2',
          className,
        )}
      >
        {children}
      </div>
    </section>
  )
}

/**
 * Uma ação imediata dentro de uma seção (inativar, excluir, redefinir senha): o que é e, ao
 * lado, o botão. Linhas seguidas ganham um fio entre elas.
 */
export function LinhaAcaoFormulario({
  titulo,
  descricao,
  children,
}: {
  titulo: ReactNode
  descricao?: ReactNode
  /** O botão da ação. */
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between [&+&]:border-t [&+&]:border-borda [&+&]:pt-5">
      <div className="min-w-0">
        <p className="flex items-center gap-2 font-semibold text-texto-forte">{titulo}</p>
        {descricao && <p className="mt-0.5 text-sm text-suave">{descricao}</p>}
      </div>
      {children}
    </div>
  )
}

/** Cartão de contexto da coluna do lado: o mesmo cartão branco das outras telas, título pequeno. */
export function CartaoResumo({ titulo, children }: { titulo: string; children: ReactNode }) {
  const idTitulo = useId()
  return (
    <section
      aria-labelledby={idTitulo}
      className="rounded-xl border border-borda bg-superficie p-4 shadow-cartao lg:p-5"
    >
      <h2
        id={idTitulo}
        className="mb-2 text-xs font-semibold tracking-[0.08em] text-suave uppercase"
      >
        {titulo}
      </h2>
      {children}
    </section>
  )
}

/**
 * Lista de linhas do resumo. Use dentro de `CartaoResumo`. É um contêiner: as linhas se
 * ajustam à largura do painel, e não à da tela.
 */
export function LinhasResumo({ children }: { children: ReactNode }) {
  return <dl className="@container divide-y divide-borda">{children}</dl>
}

/**
 * Uma linha do resumo. No painel estreito (computador de 1024px), o valor fica embaixo do
 * rótulo; com espaço, o rótulo à esquerda e o valor à direita.
 */
export function LinhaResumo({
  rotulo,
  children,
  detalhe,
}: {
  rotulo: string
  children: ReactNode
  /** Linha menor embaixo do valor (ex.: "2 × R$ 94,95 de tabela"). */
  detalhe?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-0.5 py-2.5 last:pb-0 @[15rem]:flex-row @[15rem]:items-baseline @[15rem]:justify-between @[15rem]:gap-3">
      <dt className="shrink-0 text-sm text-suave">{rotulo}</dt>
      <dd className="min-w-0 text-corpo font-medium break-words text-texto-forte @[15rem]:text-right">
        {children}
        {detalhe && <span className="block text-sm font-normal text-suave">{detalhe}</span>}
      </dd>
    </div>
  )
}
