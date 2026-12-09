import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { cn } from '@/presentation/lib/cn'

/**
 * Gráficos simples em HTML, no padrão visual do sistema: marcas finas (até 24px), cantos de 4px
 * só na ponta do dado, grade de 1px recessiva, um só eixo, texto sempre nas cores de texto e
 * dica ao passar o mouse ou focar com o teclado. Cada gráfico traz uma tabela para leitores
 * de tela (os mesmos números, sem depender da forma).
 */

export interface ColunaGrafico {
  chave: string
  /** Rótulo curto do eixo (ex.: "nov"). */
  rotulo: string
  /** Nome completo na dica e na tabela (ex.: "novembro de 2026"). */
  rotuloCompleto: string
  valor: number
  /** Linha extra da dica (ex.: "12 vendas"). */
  detalhe?: string
}

function escalaLimpa(maximo: number): number {
  if (maximo <= 0) return 1
  const magnitude = 10 ** Math.floor(Math.log10(maximo))
  for (const passo of [1, 2, 2.5, 5, 10]) {
    if (passo * magnitude >= maximo) return passo * magnitude
  }
  return 10 * magnitude
}

/** Colunas no tempo: os períodos anteriores em tom suave, o atual na cor de ação. */
export function GraficoColunas({
  colunas,
  formatar,
  formatarEixo = formatar,
  titulo,
  altura = 200,
}: {
  colunas: readonly ColunaGrafico[]
  formatar: (valor: number) => string
  formatarEixo?: (valor: number) => string
  /** Nome da tabela acessível. */
  titulo: string
  altura?: number
}) {
  const topo = escalaLimpa(Math.max(0, ...colunas.map((coluna) => coluna.valor)))
  const marcas = [topo, topo / 2, 0]
  const ultima = colunas.length - 1

  return (
    <figure className="m-0">
      <div className="flex gap-3" aria-hidden>
        {/* Eixo: três marcas redondas, o resto fica na dica e na tabela. */}
        <div
          className="flex flex-col justify-between text-right text-xs text-suave numeros"
          style={{ height: altura }}
        >
          {marcas.map((marca) => (
            <span key={marca} className="-translate-y-1/2 leading-none last:translate-y-0">
              {formatarEixo(marca)}
            </span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          <div
            className="absolute inset-x-0 top-0 flex flex-col justify-between"
            style={{ height: altura }}
          >
            {marcas.map((marca) => (
              <div key={marca} className="h-px w-full bg-borda" />
            ))}
          </div>
          <div className="relative flex items-end justify-around gap-1" style={{ height: altura }}>
            {colunas.map((coluna, indice) => {
              const atual = indice === ultima
              const alturaColuna = topo > 0 ? (coluna.valor / topo) * altura : 0
              return (
                <div
                  key={coluna.chave}
                  className="group relative flex h-full flex-1 flex-col items-center justify-end outline-none"
                  tabIndex={0}
                >
                  {atual && coluna.valor > 0 && (
                    <span className="mb-1 text-xs font-semibold whitespace-nowrap text-texto-forte numeros">
                      {formatar(coluna.valor)}
                    </span>
                  )}
                  <div
                    className={cn(
                      // Mês corrente em azul institucional; os anteriores no mesmo azul, mais claro.
                      'w-full max-w-10 rounded-t-[2px] transition-opacity group-hover:opacity-80',
                      atual ? 'bg-acao' : 'bg-prata/70',
                    )}
                    style={{ height: Math.max(coluna.valor > 0 ? 2 : 0, alturaColuna) }}
                  />
                  <Dica>
                    <span className="block font-semibold first-letter:uppercase">
                      {coluna.rotuloCompleto}
                    </span>
                    <span className="block numeros">{formatar(coluna.valor)}</span>
                    {coluna.detalhe && <span className="block text-prata">{coluna.detalhe}</span>}
                  </Dica>
                </div>
              )
            })}
          </div>
          <div className="mt-2 flex justify-around gap-1">
            {colunas.map((coluna, indice) => (
              <span
                key={coluna.chave}
                className={cn(
                  'flex-1 text-center text-xs capitalize',
                  indice === ultima ? 'font-semibold text-texto-forte' : 'text-suave',
                )}
              >
                {coluna.rotulo}
              </span>
            ))}
          </div>
        </div>
      </div>
      <TabelaAcessivel
        titulo={titulo}
        cabecalhos={['Período', 'Valor', 'Detalhe']}
        linhas={colunas.map((coluna) => [
          coluna.rotuloCompleto,
          formatar(coluna.valor),
          coluna.detalhe ?? '',
        ])}
      />
    </figure>
  )
}

export interface BarraGrafico {
  chave: string
  rotulo: ReactNode
  /** Texto do rótulo para a tabela acessível. */
  rotuloTexto: string
  valor: number
  /** Texto do valor na ponta (ex.: "R$ 1.200,00"). */
  valorTexto: string
  detalhe?: string
  /** Pinta a barra em tom de atenção (ex.: estoque baixo). Sempre com texto junto. */
  alerta?: 'atencao' | 'perigo'
}

/** Ranking em barras horizontais: rótulo em cima, barra fina, valor à direita. */
export function BarrasHorizontais({
  barras,
  titulo,
}: {
  barras: readonly BarraGrafico[]
  titulo: string
}) {
  const maximo = Math.max(0, ...barras.map((barra) => barra.valor))
  return (
    <figure className="m-0">
      <ul className="flex flex-col gap-3" aria-hidden>
        {barras.map((barra) => (
          <li key={barra.chave} className="group relative">
            <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate text-texto-forte">{barra.rotulo}</span>
              <span className="shrink-0 font-semibold text-texto-forte numeros">
                {barra.valorTexto}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-gelo">
              <div
                className={cn(
                  'h-1.5 rounded-full',
                  barra.alerta === 'perigo'
                    ? 'bg-perigo'
                    : barra.alerta === 'atencao'
                      ? 'bg-atencao'
                      : 'bg-acao',
                )}
                style={{
                  width: `${maximo > 0 ? Math.max(barra.valor > 0 ? 1.5 : 0, (barra.valor / maximo) * 100) : 0}%`,
                }}
              />
            </div>
            {barra.detalhe && <p className="mt-0.5 text-xs text-suave">{barra.detalhe}</p>}
          </li>
        ))}
      </ul>
      <TabelaAcessivel
        titulo={titulo}
        cabecalhos={['Item', 'Valor', 'Detalhe']}
        linhas={barras.map((barra) => [barra.rotuloTexto, barra.valorTexto, barra.detalhe ?? ''])}
      />
    </figure>
  )
}

export interface ParteSegmento {
  chave: string
  rotulo: string
  quantidade: number
  /** Texto complementar na legenda (ex.: valor em aberto). */
  detalhe?: string
  tom: 'sucesso' | 'atencao' | 'perigo' | 'neutro'
  icone: LucideIcon
}

const COR_TOM = {
  sucesso: 'bg-sucesso',
  atencao: 'bg-atencao',
  perigo: 'bg-perigo',
  neutro: 'bg-aco',
} as const

/**
 * Um todo dividido em partes de status (ex.: vendas pagas, parciais e pendentes). As cores são
 * as de status do sistema, e a legenda sempre tem ícone e palavra (nunca só cor).
 */
export function BarraSegmentada({
  partes,
  titulo,
}: {
  partes: readonly ParteSegmento[]
  titulo: string
}) {
  const total = partes.reduce((soma, parte) => soma + parte.quantidade, 0)
  return (
    <figure className="m-0">
      <div className="flex h-2.5 w-full gap-px overflow-hidden rounded-[2px]" aria-hidden>
        {total === 0 ? (
          <div className="h-full w-full bg-gelo" />
        ) : (
          partes
            .filter((parte) => parte.quantidade > 0)
            .map((parte) => (
              <div
                key={parte.chave}
                className={cn('group relative h-full', COR_TOM[parte.tom])}
                style={{ flexGrow: parte.quantidade }}
                title={`${parte.rotulo}: ${parte.quantidade}`}
              />
            ))
        )}
      </div>
      <ul className="mt-3 flex flex-col gap-2">
        {partes.map((parte) => {
          const Icone = parte.icone
          const percentual = total > 0 ? Math.round((parte.quantidade / total) * 100) : 0
          return (
            <li key={parte.chave} className="flex items-center gap-2.5 text-sm">
              {/* Legenda com a amostra da cor (27/11/2026), sem ícone. */}
              {void Icone}
              <span
                aria-hidden
                className={cn('size-2.5 shrink-0 rounded-[1px]', COR_TOM[parte.tom])}
              />
              <span className="flex-1 text-texto-forte">{parte.rotulo}</span>
              <span className="text-suave numeros">{parte.detalhe}</span>
              <span className="w-16 text-right font-semibold text-texto-forte numeros">
                {parte.quantidade}{' '}
                <span className="text-xs font-normal text-suave">({percentual}%)</span>
              </span>
            </li>
          )
        })}
      </ul>
      <figcaption className="sr-only">{titulo}</figcaption>
    </figure>
  )
}

function Dica({ children }: { children: ReactNode }) {
  return (
    <span
      role="tooltip"
      className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 rounded-sm bg-tinta px-3 py-2 text-xs whitespace-nowrap text-white shadow-flutuante group-hover:block group-focus:block"
    >
      {children}
    </span>
  )
}

function TabelaAcessivel({
  titulo,
  cabecalhos,
  linhas,
}: {
  titulo: string
  cabecalhos: string[]
  linhas: string[][]
}) {
  return (
    // sr-only no invólucro: uma <table> ignora width:1px e alargava a página no celular.
    <div className="sr-only">
      <table>
        <caption>{titulo}</caption>
        <thead>
          <tr>
            {cabecalhos.map((cabecalho) => (
              <th key={cabecalho} scope="col">
                {cabecalho}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((linha, indice) => (
            <tr key={indice}>
              {linha.map((celula, coluna) => (
                <td key={coluna}>{celula}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
