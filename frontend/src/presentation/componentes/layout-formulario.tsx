import { type ReactNode, useId } from 'react'

import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Cartao, TituloCartao } from '@/presentation/componentes/ui/cartao'

/**
 * Esqueleto dos formulários: as seções de um lado e, do outro, o resumo e as ações.
 *
 * - Abaixo de lg (celular e tablet): seções empilhadas e a barra Cancelar/Salvar grudada
 *   embaixo, acima da barra inferior (`--folga-inferior`). No celular os botões ocupam a
 *   largura toda, o de enviar com o dobro; no tablet (md) ficam com a largura natural, à
 *   direita. O resumo some: perto dos campos a tela já mostra o que importa.
 * - A partir de lg: grade de 12 colunas, até 1200px. Seções em 8 colunas e, nas outras 4, um
 *   painel que fica parado perto do topo enquanto a página rola, com o resumo e, embaixo, o
 *   botão principal largo e o Cancelar. Salvar fica sempre à vista, sem rolar até o fim.
 *
 * Os botões existem uma vez só: o painel da direita vira a barra de baixo no celular. Passe
 * em `acoes` o botão `type="submit"` e depois o Cancelar, nessa ordem: é a ordem do Tab e a do
 * painel do computador (o principal em cima). No celular a barra põe o principal à direita,
 * maior e perto do polegar, só pelo visual (`order`); o Tab continua principal → Cancelar,
 * que é o passo seguinte de quem acabou de preencher o último campo.
 *
 * O erro de gravação (`erro`) aparece uma vez só, junto das ações: no computador, no painel,
 * acima dos botões; no celular, dentro da barra grudada, acima deles. Assim quem tocou em
 * Salvar vê o aviso onde está olhando, sem rolar até o topo.
 */
export function LayoutFormulario({
  children,
  resumo,
  acoes,
  erro,
}: {
  /** As seções do formulário (cartões), na ordem em que se preenche. */
  children: ReactNode
  /** Cartão curto de contexto no painel do computador (ex.: `CartaoResumo`). */
  resumo?: ReactNode
  /** O botão de enviar e o Cancelar, nessa ordem. */
  acoes: ReactNode
  /** O erro ao gravar (ex.: `salvar.error`, ou um texto); vira o aviso junto das ações, com os detalhes da API. */
  erro?: unknown
}) {
  return (
    <div className="flex max-w-3xl flex-col gap-4 lg:grid lg:max-w-[75rem] lg:grid-cols-12 lg:items-start lg:gap-6">
      {/*
       * Uma superfície só para o formulário inteiro (28/11/2026): as seções deixam de ser cartões
       * soltos e passam a ser blocos separados por uma linha discreta, cada um com o seu título.
       * Menos contornos e caixas; a hierarquia vem dos títulos e do espaçamento.
       */}
      <div className="min-w-0 divide-y divide-borda overflow-hidden rounded-xl border border-borda/80 bg-superficie shadow-cartao lg:col-span-8 [&_section]:rounded-none [&_section]:border-0 [&_section]:bg-transparent [&_section]:shadow-none [&_section]:lg:p-7 [&_section+section]:border-t [&_section+section]:border-borda [&>*:not(section)]:rounded-none [&>*:not(section)]:border-0">
        {children}
      </div>

      {/* No celular este bloco não vira caixa (display: contents), para a barra grudar em
          relação ao formulário inteiro, e não só ao próprio bloco. */}
      <div className="contents lg:sticky lg:top-24 lg:col-span-4 lg:flex lg:min-w-0 lg:flex-col lg:gap-4">
        {resumo && <div className="max-lg:hidden">{resumo}</div>}
        <div className="sticky bottom-(--folga-inferior) z-10 -mx-4 flex flex-col gap-3 border-t border-borda bg-chao/95 px-4 py-3 backdrop-blur lg:static lg:mx-0 lg:gap-4 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
          {typeof erro === 'string' ? (
            <AvisoErro>{erro}</AvisoErro>
          ) : (
            erro != null && <AvisoErro erro={erro} />
          )}
          <div className="flex gap-2 max-md:*:flex-1 md:justify-end md:max-lg:*:min-w-40 lg:flex-col lg:*:w-full max-lg:[&>[type=submit]]:order-last max-md:[&>[type=submit]]:flex-[2]">
            {acoes}
          </div>
        </div>
      </div>
    </div>
  )
}

/** O cartão do painel: um título e linhas de "rótulo: valor" (ou uma frase de ajuda). */
export function CartaoResumo({ titulo, children }: { titulo: string; children: ReactNode }) {
  const idTitulo = useId()
  return (
    // Painel de resumo no azul original (como no modelo de referência): texto claro sobre o marinho.
    <Cartao
      aria-labelledby={idTitulo}
      className="tema-escuro border-transparent bg-marinho shadow-elevado"
    >
      <TituloCartao id={idTitulo} className="mb-1">
        {titulo}
      </TituloCartao>
      {children}
    </Cartao>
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
