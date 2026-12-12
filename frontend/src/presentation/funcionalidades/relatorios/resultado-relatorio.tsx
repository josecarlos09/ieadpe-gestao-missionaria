import { FileSpreadsheet, Printer } from 'lucide-react'
import { useState } from 'react'

import type { Relatorio, ResumoRelatorio } from '@/domain/entidades/financeiro'
import { Paginador } from '@/presentation/componentes/tabela/paginador'
import { Botao } from '@/presentation/componentes/ui/botao'
import { cn } from '@/presentation/lib/cn'
import {
  formatarData,
  formatarDataHora,
  formatarMoeda,
  formatarQuantidade,
} from '@/presentation/lib/formatadores'

type Coluna = Relatorio['colunas'][number]

const numerica = (c: Pick<Coluna, 'tipo'>) => c.tipo === 'moeda' || c.tipo === 'inteiro'

function formatarCelula(tipo: Coluna['tipo'], valor: string | number | null | undefined): string {
  if (valor === null || valor === undefined || valor === '') return '—'
  switch (tipo) {
    case 'moeda':
      return formatarMoeda(Number(valor))
    case 'inteiro':
      return formatarQuantidade(Number(valor))
    case 'data': {
      const [a, m, d] = String(valor).split('-').map(Number)
      return formatarData(new Date(a ?? 0, (m ?? 1) - 1, d ?? 1))
    }
    default:
      return String(valor)
  }
}

/** Primeira e última coluna com o mesmo recuo do cabeçalho do relatório. */
const CELULA = 'px-3 first:pl-4 last:pr-4 lg:first:pl-6 lg:last:pr-6'

/**
 * O relatório gerado, numa folha só: o cabeçalho (título, período, filtros, emissão e as exportações), a régua
 * de indicadores e a tabela. Sem subtotais nem faixas: cada valor aparece uma vez na linha dele, e o total
 * geral fecha a tabela. Paginada na tela (20 por página); o PDF e o Excel trazem todas as linhas.
 */
export function ResultadoRelatorio({
  relatorio,
  carregando,
  baixando,
  aoBaixar,
}: {
  relatorio: Relatorio
  carregando: boolean
  baixando?: 'pdf' | 'xlsx'
  aoBaixar: (formato: 'pdf' | 'xlsx') => void
}) {
  const [pagina, setPagina] = useState({ numero: 0, tamanho: 20, chave: '' })
  // Relatório novo (outros filtros) volta para a primeira página.
  const chave = `${relatorio.tipo}|${relatorio.filtros}|${relatorio.linhas.length}`
  const numero = pagina.chave === chave ? pagina.numero : 0
  const tamanho = pagina.tamanho
  const totalItens = relatorio.linhas.length
  const totalPaginas = Math.max(1, Math.ceil(totalItens / tamanho))
  const inicio = numero * tamanho
  const linhas = relatorio.linhas.slice(inicio, inicio + tamanho)
  const colunas = relatorio.colunas

  return (
    <section
      aria-labelledby="titulo-relatorio"
      aria-busy={carregando}
      className={cn(
        'overflow-hidden rounded-xl border border-borda bg-superficie shadow-cartao transition-opacity',
        carregando && 'opacity-60',
      )}
    >
      <header className="flex flex-col gap-3 px-4 py-4 lg:flex-row lg:items-start lg:justify-between lg:px-6 lg:py-5">
        <div className="min-w-0">
          <h2
            id="titulo-relatorio"
            className="font-titulo text-destaque font-semibold text-texto-forte"
          >
            {relatorio.titulo}
          </h2>
          <p className="mt-0.5 text-sm text-suave">
            <span className="numeros">{relatorio.periodo}</span>
            {relatorio.filtrosAplicados.map((f) => (
              <span key={f.rotulo}>
                {' · '}
                {f.rotulo}: <span className="font-medium text-texto">{f.valor}</span>
              </span>
            ))}
            {' · '}gerado em <span className="numeros">{formatarDataHora(relatorio.geradoEm)}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2 max-sm:*:flex-1">
          <Botao
            variante="contorno"
            tamanho="pequeno"
            onClick={() => aoBaixar('pdf')}
            disabled={Boolean(baixando)}
            aria-busy={baixando === 'pdf'}
            title="Abre o PDF em outra aba, pronto para imprimir ou salvar."
          >
            <Printer aria-hidden /> {baixando === 'pdf' ? 'Gerando…' : 'Imprimir ou salvar PDF'}
          </Botao>
          <Botao
            variante="contorno"
            tamanho="pequeno"
            onClick={() => aoBaixar('xlsx')}
            disabled={Boolean(baixando)}
            aria-busy={baixando === 'xlsx'}
          >
            <FileSpreadsheet aria-hidden /> {baixando === 'xlsx' ? 'Gerando…' : 'Baixar Excel'}
          </Botao>
        </div>
      </header>

      <IndicadoresRelatorio resumo={relatorio.resumo} />

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{relatorio.titulo}</caption>
          <thead className="border-b-2 border-tinta/80 text-xs font-semibold text-tinta">
            <tr>
              {colunas.map((c) => (
                <th
                  key={c.chave}
                  scope="col"
                  className={cn(
                    CELULA,
                    'pt-4 pb-2.5 whitespace-nowrap',
                    numerica(c) && 'text-right',
                  )}
                >
                  {c.titulo}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {totalItens === 0 ? (
              <tr>
                <td colSpan={colunas.length} className="px-4 py-12 text-center text-suave">
                  Nenhuma prestação de contas encontrada com esses filtros no período.
                </td>
              </tr>
            ) : (
              linhas.map((linha, i) => (
                <tr
                  key={inicio + i}
                  className="border-b border-borda transition-colors last:border-b-0 hover:bg-gelo/60"
                >
                  {colunas.map((c) => (
                    <td
                      key={c.chave}
                      className={cn(
                        CELULA,
                        'py-3',
                        numerica(c) ? 'text-right numeros' : 'text-texto',
                        c.tipo === 'data' && 'whitespace-nowrap numeros',
                        c.tipo === 'moeda' && 'whitespace-nowrap',
                      )}
                    >
                      {formatarCelula(c.tipo, linha[c.chave])}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
          <tfoot className="border-t-2 border-tinta/80 bg-gelo font-semibold text-tinta">
            <tr>
              {colunas.map((c, i) => (
                <td
                  key={c.chave}
                  className={cn(
                    CELULA,
                    'py-3.5',
                    numerica(c) && 'text-right whitespace-nowrap numeros',
                  )}
                >
                  {i === 0
                    ? 'Total geral'
                    : c.chave in relatorio.totais
                      ? formatarCelula(c.tipo, relatorio.totais[c.chave])
                      : ''}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
      {/* Até 20 linhas cabem numa página só: sem paginador. */}
      {totalItens > 20 && (
        <div className="border-t border-borda px-4 pb-4 lg:px-6">
          <Paginador
            pagina={{ numero, tamanho, totalItens, totalPaginas }}
            aoMudarPagina={(n) => setPagina({ numero: n, tamanho, chave })}
            aoMudarTamanho={(t) => setPagina({ numero: 0, tamanho: t, chave })}
          />
        </div>
      )}
    </section>
  )
}

/**
 * Os números do recorte inteiro (os mesmos do PDF e do Excel), numa régua sem caixas: o total arrecadado
 * maior, à esquerda; as contagens ao lado, separadas por fios.
 */
function IndicadoresRelatorio({ resumo }: { resumo: ResumoRelatorio }) {
  const contagens: [string, number][] = [
    ['Prestações', resumo.prestacoes],
    ['Talões', resumo.taloes],
    ['Folhas', resumo.folhas],
    ['Agentes', resumo.agentes],
    ['Congregações', resumo.congregacoes],
    ['Áreas', resumo.areas],
  ]
  return (
    <dl
      aria-label="Resumo do período"
      className="grid grid-cols-3 border-t border-borda lg:grid-cols-[minmax(0,1.7fr)_repeat(6,minmax(0,1fr))]"
    >
      <div className="col-span-3 flex flex-col gap-0.5 border-b border-borda px-4 py-3 lg:col-span-1 lg:border-b-0 lg:px-6 lg:py-4">
        <dt className="text-sm text-suave">Total arrecadado</dt>
        <dd className="font-titulo text-titulo leading-tight font-bold text-tinta numeros">
          {formatarMoeda(resumo.valor)}
        </dd>
      </div>
      {contagens.map(([rotulo, valor], i) => (
        <div
          key={rotulo}
          className={cn(
            'flex flex-col gap-0.5 border-borda px-4 py-3 lg:border-l lg:py-4',
            i % 3 !== 0 && 'max-lg:border-l',
            i < 3 && 'max-lg:border-b',
          )}
        >
          <dt className="text-xs text-suave">{rotulo}</dt>
          <dd className="text-destaque font-semibold text-texto-forte numeros">
            {formatarQuantidade(valor)}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** Valor mês a mês de cada linha (relatórios por agente e por congregação). */
export function HistoricoMensal({
  historico,
  rotulo,
}: {
  historico: NonNullable<Relatorio['historico']>
  rotulo: string
}) {
  return (
    <section
      aria-labelledby="titulo-historico"
      className="mt-5 overflow-hidden rounded-xl border border-borda bg-superficie shadow-cartao"
    >
      <header className="px-4 py-4 lg:px-6">
        <h2
          id="titulo-historico"
          className="font-titulo text-destaque font-semibold text-texto-forte"
        >
          Histórico mensal
        </h2>
        <p className="text-sm text-suave">
          Arrecadação de cada mês do período, {rotulo.toLowerCase()}.
        </p>
      </header>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Histórico mensal</caption>
          <thead className="border-y-2 border-t-borda border-b-tinta/80 text-xs font-semibold text-tinta">
            <tr>
              <th scope="col" className="sticky left-0 bg-superficie px-4 pt-3 pb-2.5 lg:px-6">
                Nome
              </th>
              {historico.meses.map((m) => (
                <th key={m} scope="col" className="px-3 pt-3 pb-2.5 text-right whitespace-nowrap">
                  {m}
                </th>
              ))}
              <th scope="col" className="px-4 pt-3 pb-2.5 text-right lg:pr-6">
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {historico.linhas.map((linha) => (
              <tr
                key={linha.rotulo}
                className="border-b border-borda last:border-b-0 hover:bg-gelo/60"
              >
                <th
                  scope="row"
                  className="sticky left-0 bg-superficie px-4 py-3 font-medium text-texto-forte lg:px-6"
                >
                  {linha.rotulo}
                </th>
                {linha.valores.map((valor, i) => (
                  <td
                    key={historico.meses[i]}
                    className={cn(
                      'px-3 py-3 text-right whitespace-nowrap numeros',
                      valor === 0 && 'text-aco',
                    )}
                  >
                    {valor === 0 ? '—' : formatarMoeda(valor)}
                  </td>
                ))}
                <td className="px-4 py-3 text-right font-semibold whitespace-nowrap text-texto-forte numeros lg:pr-6">
                  {formatarMoeda(linha.total)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t-2 border-tinta/80 bg-gelo font-semibold text-tinta">
            <tr>
              <th scope="row" className="sticky left-0 bg-gelo px-4 py-3.5 text-left lg:px-6">
                Total
              </th>
              {historico.totais.map((valor, i) => (
                <td
                  key={historico.meses[i]}
                  className="px-3 py-3.5 text-right whitespace-nowrap numeros"
                >
                  {valor === 0 ? '—' : formatarMoeda(valor)}
                </td>
              ))}
              <td className="px-4 py-3.5 text-right whitespace-nowrap numeros lg:pr-6">
                {formatarMoeda(historico.totais.reduce((soma, v) => soma + v, 0))}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  )
}
