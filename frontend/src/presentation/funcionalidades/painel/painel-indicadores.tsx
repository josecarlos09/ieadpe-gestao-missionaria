import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import {
  BookCheck,
  BookOpen,
  Boxes,
  ChevronRight,
  CircleSlash,
  Package,
  UsersRound,
  X,
} from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router'

import type { FiltrosPainel } from '@/application/portas/repositorio-financeiro'
import type { Painel, ValorAgrupado } from '@/domain/entidades/financeiro'
import { podeExecutar } from '@/domain/permissoes'
import {
  BarraSegmentada,
  BarrasHorizontais,
  GraficoColunas,
} from '@/presentation/componentes/graficos'
import { AtalhosLista } from '@/presentation/componentes/lista/atalhos-lista'
import { ROTULO_SITUACAO_TALAO } from '@/presentation/componentes/rotulos-status'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { useSessao } from '@/presentation/contexto/sessao'
import { Dinheiro } from '@/presentation/componentes/ui/dinheiro'
import { cn } from '@/presentation/lib/cn'
import {
  dataDoFiltro,
  type DefinicaoFiltro,
  textoDoFiltro,
  useFiltrosNaUrl,
} from '@/presentation/lib/filtros-url'
import { formatarData, formatarMoeda, formatarQuantidade } from '@/presentation/lib/formatadores'
import { type AtalhoPeriodo, atalhoDoPeriodo, periodoDoAtalho } from '@/presentation/lib/periodos'

import { SeloPrestacao } from '../contribuicoes/pagina-contribuicoes'
import { PesquisaApoio } from '../gestao/pesquisa-apoio'
import { SeletorPeriodo } from './seletor-periodo'
import { usePainel } from '../contribuicoes/consultas-financeiro'

const DEFINICOES: DefinicaoFiltro[] = [
  { chave: 'desde', rotulo: 'De', tipo: 'data', semCampo: true },
  { chave: 'ate', rotulo: 'Até', tipo: 'data', semCampo: true },
  { chave: 'areaId', rotulo: 'Área', tipo: 'texto', semCampo: true },
  { chave: 'congregacaoId', rotulo: 'Congregação', tipo: 'texto', semCampo: true },
]

const ATALHOS = [
  { valor: 'hoje', rotulo: 'Hoje' },
  { valor: 'mes', rotulo: 'Este mês' },
  { valor: 'mes-anterior', rotulo: 'Mês passado' },
  { valor: 'ano', rotulo: 'Este ano' },
] as const

const moedaCurta = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })

/** Indicadores do departamento: cinco cartões no topo, os filtros logo abaixo e o restante do painel. */
export function PainelIndicadores() {
  const filtrosUrl = useFiltrosNaUrl(DEFINICOES)
  const v = filtrosUrl.valores
  const filtros = useMemo<FiltrosPainel>(() => {
    const f: FiltrosPainel = {
      desde: dataDoFiltro(v.desde),
      ate: dataDoFiltro(v.ate),
      areaId: textoDoFiltro(v.areaId),
      congregacaoId: textoDoFiltro(v.congregacaoId),
    }
    return Object.fromEntries(Object.entries(f).filter(([, x]) => x !== undefined)) as FiltrosPainel
  }, [v.desde, v.ate, v.areaId, v.congregacaoId])
  const consulta = usePainel(filtros)
  const atalho = atalhoDoPeriodo(v.desde ?? '', v.ate ?? '')
  // Só o resultado do filtro em vigor: enquanto o novo chega, os números antigos ficam apagados (isFetching).
  const painel = consulta.data
  const filtrando = Boolean(v.desde || v.ate || v.areaId || v.congregacaoId)

  return (
    <section aria-labelledby="titulo-indicadores" className="flex flex-col gap-4">
      {/* 1. Filtros, no topo (acima dos cartões): título e período em vigor; atalhos de período e personalizado à
          esquerda, pesquisas de congregação e área à direita. Cada mudança mantém os outros filtros. */}
      <div className="rounded-xl border border-borda bg-superficie px-4 py-3.5 shadow-cartao lg:px-5">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="titulo-indicadores"
              className="font-titulo text-base leading-tight font-semibold text-texto-forte"
            >
              Indicadores do departamento
            </h2>
            <p className="mt-0.5 min-h-5 text-sm text-suave numeros" aria-live="polite">
              {painel && (
                <>
                  {formatarData(painel.desde)}
                  {painel.ate.getTime() !== painel.desde.getTime() && (
                    <> a {formatarData(painel.ate)}</>
                  )}
                </>
              )}
            </p>
          </div>
          {filtrando && (
            <button
              type="button"
              onClick={filtrosUrl.limpar}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium text-acao transition-colors hover:bg-acao-suave focus-visible:ring-2 focus-visible:ring-acao/40 focus-visible:outline-none"
            >
              <X className="size-4" aria-hidden />
              Limpar filtros
            </button>
          )}
        </div>
        <div className="flex flex-col gap-2.5 2xl:flex-row 2xl:items-start 2xl:justify-between 2xl:gap-4">
          {/* Período num controle só: os atalhos e o personalizado são segmentos da mesma moldura. */}
          {/* Numa linha só (nunca quebra): se faltar largura, só os atalhos rolam de lado. */}
          <div className="flex max-w-full min-w-0 flex-nowrap items-stretch gap-0.5 self-start rounded-md border border-borda bg-superficie p-0.5">
            <AtalhosLista
              rotulo="Período do painel"
              atalhos={ATALHOS}
              valor={atalho === '' ? 'mes' : (atalho ?? 'avulso')}
              aoEscolher={(valor) =>
                filtrosUrl.aplicar({ ...v, ...periodoDoAtalho(valor as AtalhoPeriodo) })
              }
              className="mb-0 min-w-0 shrink rounded-none border-0 bg-transparent p-0"
            />
            <span aria-hidden className="my-1.5 w-px shrink-0 bg-borda" />
            <SeletorPeriodo
              desde={v.desde}
              ate={v.ate}
              personalizado={atalho === undefined}
              aoAplicar={(desde, ate) => filtrosUrl.aplicar({ ...v, desde, ate })}
              aoLimpar={() => filtrosUrl.aplicar({ ...v, desde: '', ate: '' })}
            />
          </div>
          <div
            role="group"
            aria-label="Filtrar por local"
            className="grid gap-2 sm:grid-cols-2 lg:max-w-[44rem] 2xl:w-[38rem] 2xl:shrink-0"
          >
            <PesquisaApoio
              tipo="congregacoes"
              valorId={v.congregacaoId || undefined}
              aoEscolher={(id) => filtrosUrl.aplicar({ ...v, congregacaoId: id })}
            />
            <PesquisaApoio
              tipo="areas"
              valorId={v.areaId || undefined}
              aoEscolher={(id) => filtrosUrl.aplicar({ ...v, areaId: id })}
            />
          </div>
        </div>
      </div>

      {/* 2. Os cinco indicadores, sempre nesta ordem. */}
      {painel ? (
        <CartoesIndicadores painel={painel} filtros={v} atualizando={consulta.isFetching} />
      ) : consulta.isError ? null : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5" aria-busy>
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-[7.5rem] esqueleto rounded-xl" />
          ))}
        </div>
      )}

      {/* 3. Logo depois dos cartões, como antes: a arrecadação do período (com o dia e o mês) e o mapa. */}
      {painel && (
        <div
          className={cn(
            PAINEL,
            'overflow-hidden transition-opacity',
            consulta.isFetching && 'opacity-60',
          )}
        >
          <Panorama painel={painel} />
        </div>
      )}

      {consulta.isError ? (
        <AvisoErro
          erro={consulta.error}
          aoTentarDeNovo={() => void consulta.refetch()}
          tentando={consulta.isFetching}
        />
      ) : !painel ? (
        <div className="h-72 esqueleto rounded-xl" aria-busy />
      ) : (
        <div
          className={cn(
            'flex flex-col gap-4 transition-opacity',
            consulta.isFetching && 'opacity-60',
          )}
          aria-busy={consulta.isFetching}
        >
          {/* 4. Últimas prestações ao lado da tendência e da situação dos talões. */}
          <div
            className={cn(
              PAINEL,
              'grid overflow-hidden max-xl:divide-y max-xl:divide-borda xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] xl:divide-x xl:divide-borda',
            )}
          >
            <UltimasPrestacoes painel={painel} />
            <div className="flex min-w-0 flex-col">
              <Tendencia painel={painel} />
              <div className="mt-auto border-t border-borda px-5 pt-4 pb-5 lg:px-6">
                <SituacaoTaloes painel={painel} />
              </div>
            </div>
          </div>
          {/* 5. Onde a arrecadação aconteceu, num painel só, dividido em três colunas (mantido a pedido em
              11/12/2026). */}
          <div className={cn(PAINEL, 'overflow-hidden')}>
            <div className="border-b border-borda px-5 py-3.5 lg:px-6">
              <h3 className="text-sm font-semibold text-texto-forte">
                Onde a arrecadação aconteceu
              </h3>
              <p className="text-rotulo text-suave">
                Áreas, congregações e agentes no período escolhido.
              </p>
            </div>
            <div className="grid divide-borda max-lg:divide-y lg:grid-cols-3 lg:divide-x">
              <Ranking
                titulo="Por área"
                itens={painel.porArea}
                vazio="Nenhuma área com prestação no período."
              />
              <Ranking
                titulo="Congregações que mais arrecadaram"
                itens={painel.porCongregacao}
                vazio="Nenhuma congregação com prestação no período."
              />
              <Ranking
                titulo="Agentes que mais arrecadaram"
                itens={painel.desempenhoAgentes}
                vazio="Nenhum agente com prestação no período."
              />
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

const PAINEL = 'rounded-xl border border-borda bg-superficie shadow-cartao'

/**
 * Panorama: o número que mais importa (arrecadação do período, com o dia e o mês) e, ao lado, o mapa
 * missionário no mesmo tom do fundo da aplicação, sobre uma grade discreta. O único marcador é a sede
 * (Caruaru): o sistema não guarda a localização dos campos, então nenhum ponto é inventado.
 */
function Panorama({ painel }: { painel: Painel }) {
  const i = painel.indicadores
  return (
    <div className="grid lg:grid-cols-[minmax(17rem,0.8fr)_minmax(0,2fr)]">
      <div className="flex flex-col justify-center gap-5 px-5 pt-6 pb-5 lg:px-7 lg:py-8">
        <dl className="flex flex-col gap-1.5">
          <dt className="text-sm font-medium text-suave">Arrecadado no período</dt>
          <dd>
            <Dinheiro valor={i.arrecadado} tamanho="destaque" className="text-tinta" />
          </dd>
        </dl>
        <p className="-mt-3 text-rotulo text-suave numeros">
          {formatarQuantidade(i.quantidadePrestacoes)} prestações de contas no período
        </p>
        <dl className="flex gap-8 border-t border-borda pt-4">
          <Miudo rotulo="Recebido hoje" texto={formatarMoeda(i.arrecadadoHoje)} />
          <Miudo rotulo="No mês" texto={formatarMoeda(i.arrecadadoMes)} />
        </dl>
      </div>
      <MapaMissoes />
    </div>
  )
}

/** Posição da sede (Caruaru, PE) no mapa (projeção de Miller, mesma do arquivo mapa-mundi-claro.svg). */
const SEDE = { x: 40.0, y: 68.76 }

function MapaMissoes() {
  return (
    <figure
      className="relative m-0 min-h-52 overflow-hidden border-borda bg-chao max-lg:border-t lg:border-l"
      style={{
        backgroundImage:
          'linear-gradient(var(--borda) 1px, transparent 1px), linear-gradient(90deg, var(--borda) 1px, transparent 1px)',
        backgroundSize: '28px 28px',
      }}
    >
      <div className="relative mx-auto aspect-[360/179] w-full max-w-[40rem] px-3 py-4 lg:px-6 lg:py-5">
        <div className="relative size-full">
          <img
            src="/marca/mapa-mundi-claro.svg"
            alt=""
            aria-hidden
            className="size-full select-none"
            draggable={false}
          />
          {/* Sede da Secretaria: ponto vermelho (a chama do emblema) com um halo azul que pulsa devagar. */}
          <span
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${SEDE.x}%`, top: `${SEDE.y}%` }}
          >
            <span
              aria-hidden
              className="absolute inset-0 -m-2.5 rounded-full bg-acao/20 motion-safe:animate-ping"
            />
            <span
              aria-hidden
              className="relative block size-3 rounded-full border-2 border-white bg-brasa shadow-cartao"
            />
          </span>
        </div>
      </div>
      <figcaption className="sr-only">
        Mapa missionário com a sede da Secretaria de Missões em Caruaru, Pernambuco.
      </figcaption>
    </figure>
  )
}

/** Valores de face com cartão no topo (o de R$ 100 continua nos relatórios). */
const VALORES_CARTAO = [2, 10, 20, 50] as const

/**
 * Os cinco indicadores principais, no topo e sempre nesta ordem: agentes ativos e as folhas vendidas de cada
 * valor de talão no período. Cartões leves: título discreto, número em destaque e uma linha de
 * contexto. "Agentes ativos" leva à lista de agentes (com os mesmos filtros de local) para quem pode gerenciá-los.
 */
function CartoesIndicadores({
  painel,
  filtros,
  atualizando,
}: {
  painel: Painel
  filtros: Record<string, string>
  atualizando: boolean
}) {
  const sessao = useSessao()
  const i = painel.indicadores
  const podeVerAgentes = sessao ? podeExecutar(sessao.usuario.perfil, 'agentes:gerenciar') : false
  const destinoAgentes = `/agentes?${new URLSearchParams({
    situacao: 'ATIVO',
    ...(filtros.congregacaoId && { congregacaoId: filtros.congregacaoId }),
    ...(filtros.areaId && { areaId: filtros.areaId }),
  }).toString()}`
  return (
    <ul
      aria-label="Indicadores principais"
      aria-busy={atualizando}
      className={cn(
        'grid grid-cols-2 gap-3 transition-opacity sm:grid-cols-3 xl:grid-cols-5',
        atualizando && 'opacity-60',
      )}
    >
      <Indicador
        rotulo="Agentes ativos"
        valor={i.agentesAtivos}
        icone={<UsersRound className="size-[1.125rem]" strokeWidth={1.75} />}
        para={podeVerAgentes ? destinoAgentes : undefined}
        className="max-sm:col-span-2"
      >
        {formatarQuantidade(i.agentesInativos)} {i.agentesInativos === 1 ? 'inativo' : 'inativos'}
      </Indicador>
      {VALORES_CARTAO.map((face) => {
        const venda = painel.vendasPorValor.find((x) => x.valorFace === face)
        return (
          <Indicador
            key={face}
            rotulo={`Talões de R$ ${face} vendidos`}
            valor={venda?.folhas ?? 0}
            icone={
              <span className="text-[0.6875rem] font-bold tracking-tight numeros">R$ {face}</span>
            }
          >
            {(venda?.folhas ?? 0) === 1 ? 'folha' : 'folhas'} · {formatarMoeda(venda?.valor ?? 0)}
          </Indicador>
        )
      })}
    </ul>
  )
}

function Indicador({
  rotulo,
  valor,
  icone,
  para,
  className,
  children,
}: {
  rotulo: string
  valor: number
  icone: React.ReactNode
  /** Cartão clicável: leva para esta tela. */
  para?: string
  className?: string
  children?: React.ReactNode
}) {
  const conteudo = (
    <>
      <span
        aria-hidden
        className="absolute top-3.5 right-3.5 grid h-8 min-w-8 place-items-center rounded-md bg-gelo px-1.5 text-acao lg:top-4 lg:right-4"
      >
        {icone}
      </span>
      <dl className="flex flex-col gap-2">
        <dt className="pr-12 text-sm leading-snug font-semibold text-suave">{rotulo}</dt>
        <dd className="flex flex-col gap-1">
          <Numero valor={valor} />
          <span className="flex min-h-5 items-center justify-between gap-2 text-sm text-suave numeros">
            <span>{children}</span>
            {para && (
              <span className="inline-flex items-center gap-0.5 font-medium text-acao">
                Ver{' '}
                <ChevronRight
                  className="size-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden
                />
              </span>
            )}
          </span>
        </dd>
      </dl>
    </>
  )
  const base =
    'relative flex min-w-0 flex-col rounded-xl border border-borda/80 bg-superficie p-4 shadow-cartao lg:p-4.5'
  return (
    <li className={className}>
      {para ? (
        <Link
          to={para}
          viewTransition
          aria-label={`${rotulo}: ${formatarQuantidade(valor)}. Ver agentes ativos`}
          className={cn(
            base,
            'group h-full transition-[border-color,box-shadow] duration-200 hover:border-acao/40 hover:shadow-elevado focus-visible:ring-2 focus-visible:ring-acao/40 focus-visible:outline-none',
          )}
        >
          {conteudo}
        </Link>
      ) : (
        <div className={cn(base, 'h-full')}>{conteudo}</div>
      )}
    </li>
  )
}

/** Tendência: a arrecadação dos últimos 12 meses. */
function Tendencia({ painel }: { painel: Painel }) {
  return (
    <div className="px-5 pt-5 pb-4 lg:px-6">
      <h3 className="mb-3 text-sm font-semibold text-texto-forte">
        Arrecadação nos últimos 12 meses
      </h3>
      <GraficoColunas
        titulo="Arrecadação nos últimos 12 meses"
        formatar={formatarMoeda}
        formatarEixo={(n) => moedaCurta.format(n)}
        colunas={painel.evolucaoMensal.map((m) => {
          const data = new Date(Number(m.mes.slice(0, 4)), Number(m.mes.slice(5, 7)) - 1, 1)
          return {
            chave: m.mes,
            rotulo: format(data, 'MMM', { locale: ptBR }),
            rotuloCompleto: format(data, "MMMM 'de' yyyy", { locale: ptBR }),
            valor: m.valor,
            detalhe: `${formatarQuantidade(m.folhas)} folhas`,
          }
        })}
      />
    </div>
  )
}

function Numero({ valor }: { valor: number }) {
  return (
    <span className="text-[1.75rem] leading-none font-bold tracking-[-0.01em] text-tinta numeros">
      {formatarQuantidade(valor)}
    </span>
  )
}

function Miudo({ rotulo, texto }: { rotulo: string; texto: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="truncate text-xs font-medium text-suave">{rotulo}</dt>
      <dd className="text-sm font-semibold text-texto-forte numeros">{texto}</dd>
    </div>
  )
}

const ICONE_SITUACAO = {
  COM_AGENTE: BookOpen,
  DISPONIVEL: Package,
  FINALIZADO: BookCheck,
  INATIVO: CircleSlash,
}
const TOM_SITUACAO = {
  COM_AGENTE: 'atencao',
  DISPONIVEL: 'neutro',
  FINALIZADO: 'sucesso',
  INATIVO: 'perigo',
} as const

function SituacaoTaloes({ painel }: { painel: Painel }) {
  const partes = painel.situacaoTaloes
    .filter((s) => s.situacao in ICONE_SITUACAO)
    .map((s) => {
      const chave = s.situacao as keyof typeof ICONE_SITUACAO
      return {
        chave,
        rotulo: ROTULO_SITUACAO_TALAO[chave],
        quantidade: s.quantidade,
        tom: TOM_SITUACAO[chave],
        icone: ICONE_SITUACAO[chave] ?? Boxes,
      }
    })
  const total = partes.reduce((s, p) => s + p.quantidade, 0)
  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-semibold text-texto-forte">Situação dos talões</span>
        <span className="text-suave numeros">{formatarQuantidade(total)} cadastrados</span>
      </p>
      <BarraSegmentada titulo="Situação dos talões" partes={partes} />
    </div>
  )
}

function Ranking({
  titulo,
  itens,
  vazio,
}: {
  titulo: string
  itens: ValorAgrupado[]
  vazio: string
}) {
  return (
    <div className="min-w-0 px-5 pt-4 pb-5">
      <h4 className="mb-4 text-sm font-semibold text-texto-forte">{titulo}</h4>
      {itens.length === 0 ? (
        <p className="text-sm text-suave">{vazio}</p>
      ) : (
        <BarrasHorizontais
          titulo={titulo}
          barras={itens.map((item) => ({
            chave: item.id,
            rotulo: item.nome,
            rotuloTexto: item.nome,
            valor: item.valor,
            valorTexto: formatarMoeda(item.valor),
            detalhe: `${formatarQuantidade(item.folhas)} folhas`,
          }))}
        />
      )}
    </div>
  )
}

/**
 * As últimas prestações de contas. Cada uma leva às prestações daquela agente, na congregação em que foi
 * lançada, com a prestação destacada (ids reais na URL; a API confere a permissão). "Ver todas" leva à lista
 * completa, sem filtro.
 */
function UltimasPrestacoes({ painel }: { painel: Painel }) {
  return (
    <div className="min-w-0 px-3 pt-4 pb-2 lg:px-4">
      <div className="mb-1 flex items-center justify-between gap-2 px-2">
        <h3 className="text-sm font-semibold text-texto-forte">Últimas prestações de contas</h3>
        <Link
          to="/contribuicoes"
          viewTransition
          className="inline-flex items-center gap-1 rounded-md text-sm font-medium text-acao hover:underline focus-visible:ring-2 focus-visible:ring-acao/40 focus-visible:outline-none"
        >
          Ver todas <ChevronRight className="size-4" aria-hidden />
        </Link>
      </div>
      {painel.ultimasPrestacoes.length === 0 ? (
        <p className="px-2 py-6 text-corpo text-suave">
          Nenhuma prestação de contas registrada ainda.
        </p>
      ) : (
        <ul aria-label="Últimas prestações de contas" className="flex flex-col">
          {painel.ultimasPrestacoes.map((p) => (
            <li key={p.id} className="border-b border-borda/70 last:border-0">
              <Link
                to={`/contribuicoes?${new URLSearchParams({
                  agenteId: p.agente.id,
                  congregacaoId: p.congregacao.id,
                  destaque: p.id,
                }).toString()}`}
                viewTransition
                aria-label={`Prestação de ${p.agente.nome}, ${p.congregacao.nome}, ${formatarData(p.dataPrestacao)}, ${formatarMoeda(p.valorTotal)}. Abrir prestações da agente`}
                className="group flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-gelo focus-visible:ring-2 focus-visible:ring-acao/40 focus-visible:outline-none"
              >
                <span className="min-w-0">
                  <span className="block font-medium break-words text-texto-forte group-hover:text-tinta">
                    {p.agente.nome}
                  </span>
                  <span className="block text-sm break-words text-suave">{p.congregacao.nome}</span>
                  <span className="block text-xs text-suave numeros">
                    {formatarData(p.dataPrestacao)} · talão nº {p.talao.numero} ·{' '}
                    {p.quantidadeFolhas} {p.quantidadeFolhas === 1 ? 'folha' : 'folhas'} de{' '}
                    {formatarMoeda(p.valorUnitario)}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="flex flex-col items-end gap-1">
                    <Dinheiro valor={p.valorTotal} tamanho="pequeno" />
                    <SeloPrestacao prestacao={p} />
                  </span>
                  <ChevronRight
                    className="size-4 text-aco transition-transform group-hover:translate-x-0.5 group-hover:text-acao"
                    aria-hidden
                  />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
