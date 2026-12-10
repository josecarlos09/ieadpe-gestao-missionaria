import { FileSpreadsheet, FileText, Mail } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'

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
import { useCasosDeUso } from '@/presentation/contexto/casos-de-uso'
import { abrirArquivoEmAba, baixarArquivo } from '@/presentation/lib/abrir-arquivo'
import { avisarErro } from '@/presentation/lib/erros'
import { cn } from '@/presentation/lib/cn'
import { dataDoFiltro, type DefinicaoFiltro, textoDoFiltro, useFiltrosNaUrl } from '@/presentation/lib/filtros-url'
import { formatarData, formatarDataHora, formatarMoeda, formatarQuantidade } from '@/presentation/lib/formatadores'
import { type AtalhoPeriodo, atalhoDoPeriodo, periodoDoAtalho } from '@/presentation/lib/periodos'

import { useRelatorio } from '../contribuicoes/consultas-financeiro'
import { useTodosApoio } from '../gestao/consultas-gestao'
import { useEmailHabilitado } from '../integracoes/consultas-integracoes'
import { FolhaEnviarEmail } from './folha-enviar-email'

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
  const [enviando, setEnviando] = useState(false)
  const emailHabilitado = useEmailHabilitado()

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
        acoes={
          <Botao variante="contorno" comoFilho>
            <Link to="/relatorios/envios" viewTransition>
              <Mail aria-hidden /> Envios por e-mail
            </Link>
          </Botao>
        }
      />
      {/* Tipo de relatório: abas com sublinhado (um rádio por aba, para o leitor de tela). */}
      <fieldset className="mb-4 min-w-0">
        <legend className="sr-only">Relatório</legend>
        <div
          className="relative -mx-4 flex [scrollbar-width:none] gap-1 overflow-x-auto border-b border-borda px-4 lg:mx-0 lg:px-0"
          role="radiogroup"
          aria-label="Relatório"
        >
          {TIPOS_RELATORIO.map((t) => (
            <label
              key={t}
              className={cn(
                '-mb-px flex shrink-0 cursor-pointer items-center border-b-2 px-3 py-2.5 text-sm whitespace-nowrap transition-colors has-[:focus-visible]:outline-2',
                t === tipo
                  ? 'border-tinta font-semibold text-tinta'
                  : 'border-transparent font-medium text-suave hover:border-borda-forte hover:text-texto-forte',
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
              {DESCRICAO[t].titulo}
            </label>
          ))}
        </div>
        <p className="mt-2 text-sm text-suave">{DESCRICAO[tipo].texto}</p>
      </fieldset>

      {/* Filtros em dois grupos: o período (atalhos e datas) e o recorte (área e congregação). */}
      <section
        aria-label="Filtros do relatório"
        className="mb-4 grid gap-4 rounded-xl border border-borda bg-superficie p-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-0 lg:p-0"
      >
        <fieldset className="flex min-w-0 flex-col gap-3 lg:border-r lg:border-borda lg:p-4">
          <legend className="float-left mb-1 text-xs font-semibold tracking-wider text-aco uppercase">Período</legend>
          <AtalhosLista
            rotulo="Período do relatório"
            atalhos={ATALHOS}
            valor={atalhoDoPeriodo(desdeTexto, ateTexto) ?? 'avulso'}
            aoEscolher={(valor) => mudar(periodoDoAtalho(valor as AtalhoPeriodo))}
            className="clear-left mb-0"
          />
          <div className="grid gap-3 sm:grid-cols-2">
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
          </div>
        </fieldset>
        <fieldset className="flex min-w-0 flex-col gap-3 lg:p-4">
          <legend className="float-left mb-1 text-xs font-semibold tracking-wider text-aco uppercase">Recorte</legend>
          <div className="clear-left grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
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
        </fieldset>
        {problema && <AvisoErro className="lg:col-span-2 lg:m-4 lg:mt-0">{problema}</AvisoErro>}
      </section>

      {consulta.isError && !problema ? (
        <AvisoErro erro={consulta.error} aoTentarDeNovo={() => void consulta.refetch()} tentando={consulta.isFetching} />
      ) : (
        consulta.data &&
        !problema &&
        filtros && (
          <>
            <ResultadoRelatorio
              relatorio={consulta.data}
              carregando={consulta.isFetching}
              baixando={baixando}
              aoBaixar={(f) => void baixar(f)}
              emailHabilitado={emailHabilitado.data === true}
              aoEnviarEmail={() => setEnviando(true)}
            />
            {consulta.data.historico && consulta.data.historico.meses.length > 0 && (
              <HistoricoMensal historico={consulta.data.historico} rotulo={DESCRICAO[tipo].titulo} />
            )}
            <FolhaEnviarEmail
              aberta={enviando}
              aoFechar={() => setEnviando(false)}
              tipo={tipo}
              titulo={consulta.data.titulo}
              filtros={filtros}
            />
          </>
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
  emailHabilitado,
  aoEnviarEmail,
}: {
  relatorio: Relatorio
  carregando: boolean
  baixando?: 'pdf' | 'xlsx'
  aoBaixar: (formato: 'pdf' | 'xlsx') => void
  emailHabilitado: boolean
  aoEnviarEmail: () => void
}) {
  const numerico = (tipo: string) => tipo === 'moeda' || tipo === 'inteiro'
  return (
    <section
      aria-labelledby="titulo-relatorio"
      className={cn(
        'overflow-hidden rounded-xl border border-borda bg-superficie transition-opacity',
        carregando && 'opacity-60',
      )}
    >
      <header className="flex flex-col gap-3 border-b border-borda px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 id="titulo-relatorio" className="font-titulo text-base font-semibold text-texto-forte">
            {relatorio.titulo}
          </h2>
          <p className="text-sm text-suave">
            {relatorio.filtros} · gerado em {formatarDataHora(relatorio.geradoEm)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 max-sm:[&>*]:flex-1">
          <Botao variante="contorno" tamanho="pequeno" onClick={() => aoBaixar('pdf')} disabled={Boolean(baixando)} aria-busy={baixando === 'pdf'}>
            <FileText aria-hidden /> {baixando === 'pdf' ? 'Gerando…' : 'Baixar PDF'}
          </Botao>
          <Botao variante="contorno" tamanho="pequeno" onClick={() => aoBaixar('xlsx')} disabled={Boolean(baixando)} aria-busy={baixando === 'xlsx'}>
            <FileSpreadsheet aria-hidden /> {baixando === 'xlsx' ? 'Gerando…' : 'Baixar Excel'}
          </Botao>
          <Botao
            variante="contorno"
            tamanho="pequeno"
            onClick={aoEnviarEmail}
            disabled={!emailHabilitado}
            title={emailHabilitado ? undefined : 'O servidor de e-mail ainda não foi configurado.'}
          >
            <Mail aria-hidden /> Enviar por e-mail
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

/** Valor mês a mês de cada linha (relatórios por agente e por congregação). */
function HistoricoMensal({
  historico,
  rotulo,
}: {
  historico: NonNullable<Relatorio['historico']>
  rotulo: string
}) {
  return (
    <section aria-labelledby="titulo-historico" className="mt-4 overflow-hidden rounded-xl border border-borda bg-superficie">
      <header className="border-b border-borda px-4 py-3.5">
        <h2 id="titulo-historico" className="font-titulo text-base font-semibold text-texto-forte">
          Histórico mensal
        </h2>
        <p className="text-sm text-suave">Arrecadação de cada mês do período, {rotulo.toLowerCase()}.</p>
      </header>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Histórico mensal</caption>
          <thead className="bg-gelo text-xs font-semibold tracking-wide text-suave uppercase">
            <tr>
              <th scope="col" className="sticky left-0 bg-gelo px-4 py-2.5">
                Nome
              </th>
              {historico.meses.map((m) => (
                <th key={m} scope="col" className="px-3 py-2.5 text-right whitespace-nowrap normal-case">
                  {m}
                </th>
              ))}
              <th scope="col" className="px-4 py-2.5 text-right">
                Total
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-borda">
            {historico.linhas.map((linha) => (
              <tr key={linha.rotulo} className="hover:bg-gelo/60">
                <th scope="row" className="sticky left-0 bg-superficie px-4 py-2.5 font-medium text-texto-forte">
                  {linha.rotulo}
                </th>
                {linha.valores.map((valor, i) => (
                  <td key={historico.meses[i]} className={cn('px-3 py-2.5 text-right numeros', valor === 0 && 'text-aco')}>
                    {valor === 0 ? '—' : formatarMoeda(valor)}
                  </td>
                ))}
                <td className="px-4 py-2.5 text-right font-semibold text-texto-forte numeros">{formatarMoeda(linha.total)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t-2 border-tinta/70 font-semibold text-texto-forte">
            <tr>
              <th scope="row" className="sticky left-0 bg-superficie px-4 py-3 text-left">
                Total
              </th>
              {historico.totais.map((valor, i) => (
                <td key={historico.meses[i]} className="px-3 py-3 text-right numeros">
                  {formatarMoeda(valor)}
                </td>
              ))}
              <td className="px-4 py-3 text-right numeros">
                {formatarMoeda(historico.totais.reduce((soma, v) => soma + v, 0))}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  )
}
