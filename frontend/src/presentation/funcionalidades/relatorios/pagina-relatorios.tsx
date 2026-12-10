import { FileSpreadsheet, FileText } from 'lucide-react'
import { useMemo, useState } from 'react'

import { problemaDoPeriodo } from '@/application/casos-de-uso/gestao/financeiro'
import {
  type FiltrosRelatorio,
  type Relatorio,
  TIPOS_RELATORIO,
  type TipoRelatorio,
} from '@/domain/entidades/financeiro'
import { CabecalhoPagina } from '@/presentation/componentes/cabecalho-pagina'
import { AtalhosLista } from '@/presentation/componentes/lista/atalhos-lista'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Botao } from '@/presentation/componentes/ui/botao'
import { CampoTexto, GrupoCampo, Selecao } from '@/presentation/componentes/ui/campos'
import { Cartao } from '@/presentation/componentes/ui/cartao'
import { useCasosDeUso } from '@/presentation/contexto/casos-de-uso'
import { abrirArquivoEmAba, baixarArquivo } from '@/presentation/lib/abrir-arquivo'
import { avisarErro } from '@/presentation/lib/erros'
import { cn } from '@/presentation/lib/cn'
import { dataDoFiltro, type DefinicaoFiltro, textoDoFiltro, useFiltrosNaUrl } from '@/presentation/lib/filtros-url'
import { formatarData, formatarDataHora, formatarMoeda, formatarQuantidade } from '@/presentation/lib/formatadores'
import { type AtalhoPeriodo, atalhoDoPeriodo, periodoDoAtalho } from '@/presentation/lib/periodos'

import { useRelatorio } from '../contribuicoes/consultas-financeiro'
import { useTodosApoio } from '../gestao/consultas-gestao'

const DESCRICAO: Record<TipoRelatorio, { titulo: string; texto: string }> = {
  'arrecadacao-periodo': { titulo: 'Arrecadação no período', texto: 'Cada prestação de contas, dia a dia.' },
  'por-agente': { titulo: 'Por agente', texto: 'Quanto cada agente arrecadou.' },
  'por-area': { titulo: 'Por área', texto: 'Total de cada área do campo.' },
  'por-congregacao': { titulo: 'Por congregação', texto: 'Total de cada congregação.' },
  geral: { titulo: 'Geral de Caruaru', texto: 'Resumo por valor de talão.' },
}

const DEFINICOES: DefinicaoFiltro[] = [
  { chave: 'tipo', rotulo: 'Relatório', tipo: 'texto', semCampo: true },
  { chave: 'desde', rotulo: 'De', tipo: 'data', semCampo: true },
  { chave: 'ate', rotulo: 'Até', tipo: 'data', semCampo: true },
  { chave: 'areaId', rotulo: 'Área', tipo: 'texto', semCampo: true },
  { chave: 'congregacaoId', rotulo: 'Congregação', tipo: 'texto', semCampo: true },
  { chave: 'agenteId', rotulo: 'Agente', tipo: 'texto', semCampo: true },
]

const ATALHOS = [
  { valor: 'hoje', rotulo: 'Hoje' },
  { valor: 'mes', rotulo: 'Este mês' },
  { valor: 'mes-anterior', rotulo: 'Mês passado' },
  { valor: 'ano', rotulo: 'Este ano' },
] as const

/** Os cinco relatórios do departamento: escolha, filtros, a tabela na tela e os mesmos números em PDF e Excel. */
export function PaginaRelatorios() {
  const filtrosUrl = useFiltrosNaUrl(DEFINICOES)
  const v = filtrosUrl.valores
  const tipo: TipoRelatorio = (TIPOS_RELATORIO as readonly string[]).includes(v.tipo ?? '')
    ? (v.tipo as TipoRelatorio)
    : 'arrecadacao-periodo'
  const mes = periodoDoAtalho('mes')
  const desdeTexto = v.desde || mes.desde
  const ateTexto = v.ate || mes.ate
  const desde = dataDoFiltro(desdeTexto)
  const ate = dataDoFiltro(ateTexto)
  const problema = problemaDoPeriodo(desde, ate)
  const filtros = useMemo<FiltrosRelatorio | undefined>(() => {
    if (problema || !desde || !ate) return undefined
    const f: FiltrosRelatorio = {
      desde,
      ate,
      areaId: textoDoFiltro(v.areaId),
      congregacaoId: textoDoFiltro(v.congregacaoId),
      agenteId: textoDoFiltro(v.agenteId),
    }
    return Object.fromEntries(Object.entries(f).filter(([, x]) => x !== undefined)) as FiltrosRelatorio
    // As datas vêm do texto da URL: comparar o texto evita recriar o filtro a cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [problema, desdeTexto, ateTexto, v.areaId, v.congregacaoId, v.agenteId])
  const consulta = useRelatorio(tipo, filtros)
  const areas = useTodosApoio('areas')
  const congregacoes = useTodosApoio('congregacoes')
  const { relatorios } = useCasosDeUso().financeiro
  const [baixando, setBaixando] = useState<'pdf' | 'xlsx'>()

  function mudar(parte: Record<string, string>) {
    filtrosUrl.aplicar({ ...v, desde: desdeTexto, ate: ateTexto, ...parte })
  }

  async function baixar(formato: 'pdf' | 'xlsx') {
    if (!filtros) return
    setBaixando(formato)
    try {
      const gerar = () => relatorios.arquivo(tipo, filtros, formato)
      await (formato === 'pdf' ? abrirArquivoEmAba(gerar) : baixarArquivo(gerar))
    } catch (erro) {
      avisarErro(erro)
    } finally {
      setBaixando(undefined)
    }
  }

  return (
    <>
      <CabecalhoPagina
        titulo="Relatórios"
        descricao="Arrecadação do departamento por período, agente, área e congregação. Estornos não entram."
      />
      <fieldset className="mb-4">
        <legend className="mb-2 text-sm font-medium text-texto-forte">Relatório</legend>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5" role="radiogroup" aria-label="Relatório">
          {TIPOS_RELATORIO.map((t) => (
            <label
              key={t}
              className={cn(
                'flex cursor-pointer flex-col gap-0.5 rounded-xl border bg-superficie p-3.5 shadow-cartao transition-colors has-[:focus-visible]:outline-2',
                t === tipo ? 'border-acao ring-1 ring-acao' : 'border-borda/80 hover:border-borda-forte',
              )}
            >
              <input
                type="radio"
                name="tipo-relatorio"
                value={t}
                checked={t === tipo}
                onChange={() => mudar({ tipo: t })}
                className="sr-only"
              />
              <span className="font-semibold text-texto-forte">{DESCRICAO[t].titulo}</span>
              <span className="text-sm text-suave">{DESCRICAO[t].texto}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <Cartao className="mb-4 flex flex-col gap-4">
        <AtalhosLista
          rotulo="Período do relatório"
          atalhos={ATALHOS}
          valor={atalhoDoPeriodo(desdeTexto, ateTexto) ?? 'avulso'}
          aoEscolher={(valor) => mudar(periodoDoAtalho(valor as AtalhoPeriodo))}
          className="mb-0"
        />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <GrupoCampo rotulo="De">
            {(a11y) => (
              <CampoTexto {...a11y} type="date" className="numeros" value={desdeTexto} onChange={(e) => mudar({ desde: e.target.value })} />
            )}
          </GrupoCampo>
          <GrupoCampo rotulo="Até">
            {(a11y) => (
              <CampoTexto {...a11y} type="date" className="numeros" value={ateTexto} onChange={(e) => mudar({ ate: e.target.value })} />
            )}
          </GrupoCampo>
          <GrupoCampo rotulo="Área">
            {(a11y) => (
              <Selecao {...a11y} value={v.areaId ?? ''} onChange={(e) => mudar({ areaId: e.target.value })}>
                <option value="">Todas</option>
                {(areas.data ?? []).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nome}
                  </option>
                ))}
              </Selecao>
            )}
          </GrupoCampo>
          <GrupoCampo rotulo="Congregação">
            {(a11y) => (
              <Selecao {...a11y} value={v.congregacaoId ?? ''} onChange={(e) => mudar({ congregacaoId: e.target.value })}>
                <option value="">Todas</option>
                {(congregacoes.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </Selecao>
            )}
          </GrupoCampo>
        </div>
        {problema && <AvisoErro>{problema}</AvisoErro>}
      </Cartao>

      {consulta.isError && !problema ? (
        <AvisoErro erro={consulta.error} aoTentarDeNovo={() => void consulta.refetch()} tentando={consulta.isFetching} />
      ) : (
        consulta.data &&
        !problema && (
          <ResultadoRelatorio
            relatorio={consulta.data}
            carregando={consulta.isFetching}
            baixando={baixando}
            aoBaixar={(f) => void baixar(f)}
          />
        )
      )}
    </>
  )
}

function formatar(tipo: Relatorio['colunas'][number]['tipo'], valor: string | number | null | undefined): string {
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

function ResultadoRelatorio({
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
  const numerico = (tipo: string) => tipo === 'moeda' || tipo === 'inteiro'
  return (
    <section
      aria-labelledby="titulo-relatorio"
      className={cn(
        'overflow-hidden rounded-xl border border-borda/80 bg-superficie shadow-cartao transition-opacity',
        carregando && 'opacity-60',
      )}
    >
      <header className="flex flex-col gap-3 border-b border-borda p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 id="titulo-relatorio" className="font-titulo text-lg font-semibold text-texto-forte">
            {relatorio.titulo}
          </h2>
          <p className="text-sm text-suave">
            {relatorio.filtros} · gerado em {formatarDataHora(relatorio.geradoEm)}
          </p>
        </div>
        <div className="flex gap-2">
          <Botao variante="contorno" onClick={() => aoBaixar('pdf')} disabled={Boolean(baixando)} aria-busy={baixando === 'pdf'}>
            <FileText aria-hidden /> {baixando === 'pdf' ? 'Gerando…' : 'Baixar PDF'}
          </Botao>
          <Botao variante="contorno" onClick={() => aoBaixar('xlsx')} disabled={Boolean(baixando)} aria-busy={baixando === 'xlsx'}>
            <FileSpreadsheet aria-hidden /> {baixando === 'xlsx' ? 'Gerando…' : 'Baixar Excel'}
          </Botao>
        </div>
      </header>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{relatorio.titulo}</caption>
          <thead className="bg-gelo text-xs font-semibold tracking-wide text-suave uppercase">
            <tr>
              {relatorio.colunas.map((c) => (
                <th key={c.chave} scope="col" className={cn('px-4 py-2.5 whitespace-nowrap', numerico(c.tipo) && 'text-right')}>
                  {c.titulo}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-borda">
            {relatorio.linhas.length === 0 ? (
              <tr>
                <td colSpan={relatorio.colunas.length} className="px-4 py-8 text-center text-suave">
                  Nenhuma prestação de contas com esses filtros.
                </td>
              </tr>
            ) : (
              relatorio.linhas.map((linha, i) => (
                <tr key={i} className="hover:bg-gelo/60">
                  {relatorio.colunas.map((c) => (
                    <td
                      key={c.chave}
                      className={cn('px-4 py-2.5', numerico(c.tipo) ? 'text-right numeros' : 'text-texto', c.tipo === 'data' && 'numeros')}
                    >
                      {formatar(c.tipo, linha[c.chave])}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
          <tfoot className="border-t-2 border-tinta/70 font-semibold text-texto-forte">
            <tr>
              {relatorio.colunas.map((c, i) => (
                <td key={c.chave} className={cn('px-4 py-3', numerico(c.tipo) && 'text-right numeros')}>
                  {i === 0 ? 'Total' : c.chave in relatorio.totais ? formatar(c.tipo, relatorio.totais[c.chave]) : ''}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  )
}
