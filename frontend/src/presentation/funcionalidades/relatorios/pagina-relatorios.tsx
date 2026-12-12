import { FileSearch, RotateCcw } from 'lucide-react'
import { type FormEvent, type ReactNode, useEffect, useId, useMemo, useState } from 'react'

import { problemaDoPeriodo } from '@/application/casos-de-uso/gestao/financeiro'
import {
  type FiltrosRelatorio,
  TIPOS_RELATORIO,
  type TipoRelatorio,
} from '@/domain/entidades/financeiro'
import { CabecalhoPagina } from '@/presentation/componentes/cabecalho-pagina'
import { AtalhosLista } from '@/presentation/componentes/lista/atalhos-lista'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Botao } from '@/presentation/componentes/ui/botao'
import { CampoTexto, GrupoCampo } from '@/presentation/componentes/ui/campos'
import { Esqueleto } from '@/presentation/componentes/ui/esqueleto'
import { useCasosDeUso } from '@/presentation/contexto/casos-de-uso'
import { abrirArquivoEmAba, baixarArquivo } from '@/presentation/lib/abrir-arquivo'
import { cn } from '@/presentation/lib/cn'
import { avisarErro } from '@/presentation/lib/erros'
import { dataDoFiltro, type DefinicaoFiltro, useFiltrosNaUrl } from '@/presentation/lib/filtros-url'
import { type AtalhoPeriodo, atalhoDoPeriodo, periodoDoAtalho } from '@/presentation/lib/periodos'

import { useRelatorio } from '../contribuicoes/consultas-financeiro'
import { PesquisaApoio } from '../gestao/pesquisa-apoio'
import {
  DEFINICOES_RELATORIOS,
  ORDEM_RELATORIOS,
  RECORTES,
  type RecorteRelatorio,
} from './definicoes-relatorios'
import { PesquisaAgente } from './pesquisa-agente'
import { HistoricoMensal, ResultadoRelatorio } from './resultado-relatorio'

const DEFINICOES: DefinicaoFiltro[] = [
  { chave: 'tipo', rotulo: 'Relatório', tipo: 'texto', semCampo: true },
  { chave: 'desde', rotulo: 'De', tipo: 'data', semCampo: true },
  { chave: 'ate', rotulo: 'Até', tipo: 'data', semCampo: true },
  { chave: 'talao', rotulo: 'Talão', tipo: 'texto', semCampo: true },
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

/** Os parâmetros de um relatório, como texto (o formato da URL e do formulário). */
type Parametros = { desde: string; ate: string } & Record<RecorteRelatorio, string>

/** Sem nada escolhido: o mês corrente, sem recortes. */
function padrao(): Parametros {
  return { ...periodoDoAtalho('mes'), talao: '', areaId: '', congregacaoId: '', agenteId: '' }
}

/** Só os recortes que o relatório oferece; o resto fica vazio. */
function doRelatorio(tipo: TipoRelatorio, valores: Partial<Record<string, string>>): Parametros {
  const base = padrao()
  const aceitos = DEFINICOES_RELATORIOS[tipo].recortes
  return {
    desde: valores.desde || base.desde,
    ate: valores.ate || base.ate,
    ...(Object.fromEntries(
      RECORTES.map((r) => [r, aceitos.includes(r) ? (valores[r] ?? '').trim() : '']),
    ) as Record<RecorteRelatorio, string>),
  }
}

/**
 * Cada relatório guarda os próprios filtros: os últimos usados em cada aba ficam na sessão do navegador, e
 * voltar a uma aba traz os dela, sem herdar os da aba de onde se veio.
 */
const CHAVE_MEMORIA = 'missoes:relatorios:filtros'

function lerMemoria(): Partial<Record<TipoRelatorio, Parametros>> {
  try {
    return JSON.parse(sessionStorage.getItem(CHAVE_MEMORIA) ?? '{}') as Partial<
      Record<TipoRelatorio, Parametros>
    >
  } catch {
    return {}
  }
}

function gravarMemoria(tipo: TipoRelatorio, parametros: Parametros) {
  try {
    sessionStorage.setItem(CHAVE_MEMORIA, JSON.stringify({ ...lerMemoria(), [tipo]: parametros }))
  } catch {
    // Sem armazenamento (modo privado restrito): cada aba volta ao mês corrente.
  }
}

/** Para a URL: só o que tem valor. */
function naUrl(tipo: TipoRelatorio, p: Parametros): Record<string, string> {
  return Object.fromEntries(Object.entries({ tipo, ...p }).filter(([, v]) => v !== ''))
}

/**
 * Os seis relatórios da Secretaria, cada um na sua aba e com os seus filtros. O formulário é um rascunho:
 * nada muda no resultado até "Gerar relatório". O resultado (indicadores, tabela, histórico) e o PDF e o Excel
 * saem exatamente dos filtros aplicados, que ficam na URL.
 */
export function PaginaRelatorios() {
  const filtrosUrl = useFiltrosNaUrl(DEFINICOES)
  const v = filtrosUrl.valores
  const tipo: TipoRelatorio = (TIPOS_RELATORIO as readonly string[]).includes(v.tipo ?? '')
    ? (v.tipo as TipoRelatorio)
    : 'arrecadacao-periodo'
  const definicao = DEFINICOES_RELATORIOS[tipo]

  // Aplicados: os da URL, só com os recortes que este relatório aceita.
  const aplicados = useMemo(
    () => doRelatorio(tipo, v),
    // A assinatura muda quando qualquer valor da URL muda.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tipo, filtrosUrl.assinatura],
  )
  const chaveAplicados = JSON.stringify([tipo, aplicados])

  // Rascunho do formulário: recomeça dos aplicados quando eles mudam (outra aba, voltar do navegador).
  const [rascunho, setRascunho] = useState(aplicados)
  const [base, setBase] = useState(chaveAplicados)
  if (base !== chaveAplicados) {
    setBase(chaveAplicados)
    setRascunho(aplicados)
  }
  const alterado = JSON.stringify([tipo, rascunho]) !== chaveAplicados

  useEffect(() => {
    gravarMemoria(tipo, aplicados)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveAplicados])

  const desde = dataDoFiltro(aplicados.desde)
  const ate = dataDoFiltro(aplicados.ate)
  const problemaAplicado = problemaDoPeriodo(desde, ate)
  const problemaRascunho = problemaDoPeriodo(
    dataDoFiltro(rascunho.desde),
    dataDoFiltro(rascunho.ate),
  )
  const filtros = useMemo<FiltrosRelatorio | undefined>(() => {
    if (problemaAplicado || !desde || !ate) return undefined
    return {
      desde,
      ate,
      ...(aplicados.talao && { talao: aplicados.talao }),
      ...(aplicados.areaId && { areaId: aplicados.areaId }),
      ...(aplicados.congregacaoId && { congregacaoId: aplicados.congregacaoId }),
      ...(aplicados.agenteId && { agenteId: aplicados.agenteId }),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveAplicados, problemaAplicado])
  const consulta = useRelatorio(tipo, filtros)
  const { relatorios } = useCasosDeUso().financeiro
  const [baixando, setBaixando] = useState<'pdf' | 'xlsx'>()

  function mudar(parte: Partial<Parametros>) {
    setRascunho((atual) => ({ ...atual, ...parte }))
  }

  function gerar(evento: FormEvent) {
    evento.preventDefault()
    if (problemaRascunho) return
    const novos = doRelatorio(tipo, rascunho)
    if (JSON.stringify([tipo, novos]) === chaveAplicados) void consulta.refetch()
    else filtrosUrl.aplicar(naUrl(tipo, novos))
  }

  function limpar() {
    filtrosUrl.aplicar(naUrl(tipo, padrao()))
    setRascunho(padrao())
  }

  function trocarRelatorio(novo: TipoRelatorio) {
    filtrosUrl.aplicar(naUrl(novo, doRelatorio(novo, lerMemoria()[novo] ?? {})))
  }

  async function baixar(formato: 'pdf' | 'xlsx') {
    if (!filtros) return
    setBaixando(formato)
    try {
      const gerarArquivo = () => relatorios.arquivo(tipo, filtros, formato)
      await (formato === 'pdf' ? abrirArquivoEmAba(gerarArquivo) : baixarArquivo(gerarArquivo))
    } catch (erro) {
      avisarErro(erro)
    } finally {
      setBaixando(undefined)
    }
  }

  const aceita = (recorte: RecorteRelatorio) => definicao.recortes.includes(recorte)
  const quantosRecortes = definicao.recortes.length

  return (
    <>
      <CabecalhoPagina titulo="Relatórios da Secretaria de Missões" tituloVisivelNoCelular />

      {/* Modalidade: abas com ícone e sublinhado (um rádio por aba, para o leitor de tela). */}
      <fieldset className="mb-4 min-w-0">
        <legend className="sr-only">Relatório</legend>
        <div
          className="relative -mx-4 flex [scrollbar-width:none] gap-1 overflow-x-auto border-b border-borda px-4 lg:mx-0 lg:px-0"
          role="radiogroup"
          aria-label="Relatório"
        >
          {ORDEM_RELATORIOS.map((t) => {
            const Icone = DEFINICOES_RELATORIOS[t].icone
            return (
              <label
                key={t}
                className={cn(
                  '-mb-px flex shrink-0 cursor-pointer items-center gap-2 border-b-2 px-3 py-3 text-sm whitespace-nowrap transition-colors has-[:focus-visible]:outline-2',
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
                  onChange={() => trocarRelatorio(t)}
                  className="sr-only"
                />
                <Icone aria-hidden className="size-4 shrink-0" />
                {DEFINICOES_RELATORIOS[t].titulo}
              </label>
            )
          })}
        </div>
        <p className="mt-2.5 text-sm text-suave">{definicao.descricao}</p>
      </fieldset>

      {/* Formulário de geração: período, recortes (só os deste relatório) e as ações, numa folha só. */}
      <form
        onSubmit={gerar}
        aria-label="Filtros do relatório"
        noValidate
        className="mb-5 overflow-clip rounded-xl border border-borda bg-superficie shadow-cartao"
      >
        <div className="divide-y divide-borda">
          <GrupoFiltros
            titulo="Período"
            descricao="Um atalho ou as datas de início e fim. Até 366 dias."
          >
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] xl:items-end">
              <div className="flex min-w-0 flex-col gap-1.5 md:col-span-2 xl:col-span-1">
                <span aria-hidden className="text-sm font-medium text-texto-forte">
                  Atalhos
                </span>
                <AtalhosLista
                  rotulo="Atalhos de período"
                  atalhos={ATALHOS}
                  valor={atalhoDoPeriodo(rascunho.desde, rascunho.ate) ?? 'avulso'}
                  aoEscolher={(valor) => mudar(periodoDoAtalho(valor as AtalhoPeriodo))}
                  className="mb-0 [&>button]:min-h-9.5 lg:[&>button]:min-h-7.5"
                />
              </div>
              <GrupoCampo rotulo="De">
                {(a11y) => (
                  <CampoTexto
                    {...a11y}
                    type="date"
                    className="numeros"
                    aria-invalid={Boolean(problemaRascunho) || undefined}
                    value={rascunho.desde}
                    onChange={(e) => mudar({ desde: e.target.value })}
                  />
                )}
              </GrupoCampo>
              <GrupoCampo rotulo="Até">
                {(a11y) => (
                  <CampoTexto
                    {...a11y}
                    type="date"
                    className="numeros"
                    aria-invalid={Boolean(problemaRascunho) || undefined}
                    value={rascunho.ate}
                    onChange={(e) => mudar({ ate: e.target.value })}
                  />
                )}
              </GrupoCampo>
            </div>
            {problemaRascunho && (
              <p role="alert" className="mt-2 text-sm font-medium text-perigo">
                {problemaRascunho}
              </p>
            )}
          </GrupoFiltros>

          {quantosRecortes > 0 && (
            <GrupoFiltros
              titulo="Filtrar por"
              descricao="Opcional. Em branco, o relatório inclui todos."
            >
              <div
                className={cn(
                  'grid gap-3 sm:grid-cols-2',
                  quantosRecortes === 3 && 'xl:grid-cols-3',
                  quantosRecortes === 4 && 'xl:grid-cols-4',
                )}
              >
                {aceita('talao') && (
                  <GrupoCampo rotulo="Número do talão">
                    {(a11y) => (
                      <CampoTexto
                        {...a11y}
                        className="numeros"
                        placeholder="Ex.: 13951"
                        autoComplete="off"
                        spellCheck={false}
                        maxLength={30}
                        value={rascunho.talao}
                        onChange={(e) => mudar({ talao: e.target.value })}
                      />
                    )}
                  </GrupoCampo>
                )}
                {/* Pesquisa sob demanda (autocompletar): a tela não carrega todos os cadastros. */}
                {aceita('areaId') && (
                  <PesquisaApoio
                    tipo="areas"
                    valorId={rascunho.areaId || undefined}
                    aoEscolher={(id) => mudar({ areaId: id })}
                    rotuloVisivel
                    compacto
                  />
                )}
                {aceita('congregacaoId') && (
                  <PesquisaApoio
                    tipo="congregacoes"
                    valorId={rascunho.congregacaoId || undefined}
                    aoEscolher={(id) => mudar({ congregacaoId: id })}
                    rotuloVisivel
                    compacto
                  />
                )}
                {aceita('agenteId') && (
                  <PesquisaAgente
                    valorId={rascunho.agenteId || undefined}
                    aoEscolher={(id) => mudar({ agenteId: id })}
                  />
                )}
              </div>
            </GrupoFiltros>
          )}
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-borda bg-gelo/50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between lg:px-6">
          <p className="text-sm text-suave" aria-live="polite">
            {alterado
              ? 'Os filtros mudaram. Gere o relatório para atualizar o resultado.'
              : 'O resultado abaixo segue exatamente estes filtros.'}
          </p>
          <div className="flex gap-2 max-sm:*:flex-1">
            <Botao type="button" variante="fantasma" onClick={limpar}>
              <RotateCcw aria-hidden /> Limpar filtros
            </Botao>
            <Botao
              type="submit"
              disabled={Boolean(problemaRascunho)}
              aria-busy={consulta.isFetching}
            >
              <FileSearch aria-hidden /> Gerar relatório
            </Botao>
          </div>
        </div>
      </form>

      {problemaAplicado ? null : consulta.isError ? (
        <AvisoErro
          erro={consulta.error}
          aoTentarDeNovo={() => void consulta.refetch()}
          tentando={consulta.isFetching}
        />
      ) : !consulta.data || !filtros ? (
        <EsqueletoRelatorio />
      ) : (
        <>
          <ResultadoRelatorio
            relatorio={consulta.data}
            carregando={consulta.isFetching}
            baixando={baixando}
            aoBaixar={(f) => void baixar(f)}
          />
          {consulta.data.historico && consulta.data.historico.meses.length > 0 && (
            <HistoricoMensal historico={consulta.data.historico} rotulo={definicao.titulo} />
          )}
        </>
      )}
    </>
  )
}

/** Uma faixa do formulário: título e uma frase à esquerda (no computador), os campos à direita. */
function GrupoFiltros({
  titulo,
  descricao,
  children,
}: {
  titulo: string
  descricao: string
  children: ReactNode
}) {
  const id = useId()
  return (
    <fieldset
      aria-labelledby={id}
      className="grid min-w-0 gap-3 px-4 py-4 lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-6 lg:px-6 lg:py-5"
    >
      <div>
        <h2 id={id} className="font-titulo text-corpo font-semibold text-texto-forte">
          {titulo}
        </h2>
        <p className="text-sm text-suave">{descricao}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </fieldset>
  )
}

/** Enquanto o primeiro resultado não chega: o desenho do relatório. */
function EsqueletoRelatorio() {
  return (
    <div
      aria-busy="true"
      aria-label="Carregando relatório"
      className="flex flex-col gap-3 rounded-xl border border-borda bg-superficie p-5"
    >
      <Esqueleto className="h-6 w-56" />
      <Esqueleto className="h-4 w-80" />
      <Esqueleto className="h-16 w-full" />
      {Array.from({ length: 6 }, (_, i) => (
        <Esqueleto key={i} className="h-8 w-full" />
      ))}
    </div>
  )
}
