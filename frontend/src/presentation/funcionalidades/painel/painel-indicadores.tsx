import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { BookCheck, BookOpen, Boxes, ChevronRight, CircleSlash, Package } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router'

import type { FiltrosPainel } from '@/application/portas/repositorio-financeiro'
import type { Painel, ValorAgrupado } from '@/domain/entidades/financeiro'
import { BarraSegmentada, BarrasHorizontais, GraficoColunas } from '@/presentation/componentes/graficos'
import { AtalhosLista } from '@/presentation/componentes/lista/atalhos-lista'
import { ROTULO_SITUACAO_TALAO } from '@/presentation/componentes/rotulos-status'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Selecao } from '@/presentation/componentes/ui/campos'
import { Dinheiro } from '@/presentation/componentes/ui/dinheiro'
import { cn } from '@/presentation/lib/cn'
import { dataDoFiltro, type DefinicaoFiltro, textoDoFiltro, useFiltrosNaUrl } from '@/presentation/lib/filtros-url'
import { formatarData, formatarMoeda, formatarQuantidade } from '@/presentation/lib/formatadores'
import { type AtalhoPeriodo, atalhoDoPeriodo, periodoDoAtalho } from '@/presentation/lib/periodos'

import { SeloPrestacao } from '../contribuicoes/pagina-contribuicoes'
import { usePainel } from '../contribuicoes/consultas-financeiro'
import { useTodosApoio } from '../gestao/consultas-gestao'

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

/** Indicadores do departamento: filtros na URL (período, área, congregação), números, gráficos e últimas prestações. */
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
  const areas = useTodosApoio('areas')
  const congregacoes = useTodosApoio('congregacoes')
  const atalho = atalhoDoPeriodo(v.desde ?? '', v.ate ?? '')
  const painel = consulta.data

  return (
    <section aria-labelledby="titulo-indicadores" className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 2xl:flex-row 2xl:items-end 2xl:justify-between">
        <div>
          <h2 id="titulo-indicadores" className="font-titulo text-base font-semibold text-texto-forte">
            Indicadores do departamento
          </h2>
          {painel && (
            <p className="text-sm text-suave numeros">
              {formatarData(painel.desde)}
              {painel.ate.getTime() !== painel.desde.getTime() && <> a {formatarData(painel.ate)}</>}
              {' · '}estornos não entram
            </p>
          )}
        </div>
        <div className="flex flex-col gap-2 xl:flex-row xl:items-center">
          <AtalhosLista
            rotulo="Período do painel"
            atalhos={ATALHOS}
            valor={atalho === '' ? 'mes' : (atalho ?? 'avulso')}
            aoEscolher={(valor) => filtrosUrl.aplicar({ ...v, ...periodoDoAtalho(valor as AtalhoPeriodo) })}
            className="mb-0"
          />
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Selecao
              aria-label="Área"
              value={v.areaId ?? ''}
              onChange={(e) => filtrosUrl.aplicar({ ...v, areaId: e.target.value })}
              className="sm:w-44"
            >
              <option value="">Todas as áreas</option>
              {(areas.data ?? []).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nome}
                </option>
              ))}
            </Selecao>
            <Selecao
              aria-label="Congregação"
              value={v.congregacaoId ?? ''}
              onChange={(e) => filtrosUrl.aplicar({ ...v, congregacaoId: e.target.value })}
              className="sm:w-52"
            >
              <option value="">Todas as congregações</option>
              {(congregacoes.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </Selecao>
          </div>
        </div>
      </div>

      {consulta.isError ? (
        <AvisoErro erro={consulta.error} aoTentarDeNovo={() => void consulta.refetch()} tentando={consulta.isFetching} />
      ) : !painel ? (
        <div className="h-36 rounded-xl esqueleto" aria-busy />
      ) : (
        <div className={cn('flex flex-col gap-5 transition-opacity', consulta.isFetching && 'opacity-60')}>
          {/* Um painel só, dividido por linhas finas: panorama com o mapa, faixa de indicadores e, embaixo,
              as últimas prestações ao lado da tendência e da situação dos talões. */}
          <div className={cn(PAINEL, 'overflow-hidden')}>
            <Panorama painel={painel} />
            <FaixaIndicadores painel={painel} />
            <div className="grid border-t border-borda xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] xl:divide-x xl:divide-borda max-xl:divide-y max-xl:divide-borda">
              <UltimasPrestacoes painel={painel} />
              <div className="flex min-w-0 flex-col">
                <Tendencia painel={painel} />
                <div className="mt-auto border-t border-borda px-5 pt-4 pb-5 lg:px-6">
                  <SituacaoTaloes painel={painel} />
                </div>
              </div>
            </div>
          </div>
          {/* Onde a arrecadação aconteceu, num painel só, dividido em três colunas. */}
          <div className={cn(PAINEL, 'overflow-hidden')}>
            <div className="border-b border-borda px-5 py-3.5 lg:px-6">
              <h3 className="text-sm font-semibold text-texto-forte">Onde a arrecadação aconteceu</h3>
              <p className="text-rotulo text-suave">Áreas, congregações e agentes no período escolhido.</p>
            </div>
            <div className="grid divide-borda max-lg:divide-y lg:grid-cols-3 lg:divide-x">
              <Ranking titulo="Por área" itens={painel.porArea} vazio="Nenhuma área com prestação no período." />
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
      <div className="relative mx-auto aspect-[360/179] w-full max-w-[52rem] px-3 py-4 lg:px-6 lg:py-6">
        <div className="relative size-full">
          <img src="/marca/mapa-mundi-claro.svg" alt="" aria-hidden className="size-full select-none" draggable={false} />
          {/* Sede da Secretaria: ponto vermelho (a chama do emblema) com um halo azul que pulsa devagar. */}
          <span
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${SEDE.x}%`, top: `${SEDE.y}%` }}
          >
            <span aria-hidden className="absolute inset-0 -m-2.5 rounded-full bg-acao/20 motion-safe:animate-ping" />
            <span aria-hidden className="relative block size-3 rounded-full border-2 border-white bg-brasa shadow-cartao" />
          </span>
          <span
            className="absolute ml-3 -translate-y-1/2 rounded-md bg-superficie/95 px-2 py-1 text-xs font-medium whitespace-nowrap text-texto-forte shadow-cartao"
            style={{ left: `${SEDE.x}%`, top: `${SEDE.y}%` }}
          >
            Caruaru · sede
          </span>
        </div>
      </div>
      <figcaption className="sr-only">Mapa missionário com a sede da Secretaria de Missões em Caruaru, Pernambuco.</figcaption>
    </figure>
  )
}

/** Talões e agentes numa faixa só, separados por linhas finas (sem um cartão para cada número). */
function FaixaIndicadores({ painel }: { painel: Painel }) {
  const i = painel.indicadores
  return (
    <dl className="grid grid-cols-2 border-t border-borda sm:grid-cols-3 xl:grid-cols-5 [&>div]:border-borda max-sm:[&>div:nth-child(even)]:border-l max-sm:[&>div:nth-child(n+3)]:border-t sm:max-xl:[&>div:not(:nth-child(3n+1))]:border-l sm:max-xl:[&>div:nth-child(n+4)]:border-t xl:[&>div+div]:border-l">
      <Indicador rotulo="Talões distribuídos" valor={i.taloesDistribuidos}>
        {formatarQuantidade(i.taloesComAgente)} com agentes agora
      </Indicador>
      <Indicador rotulo="Agentes ativos" valor={i.agentesAtivos}>
        {formatarQuantidade(i.agentesInativos)} inativos
      </Indicador>
      <Indicador rotulo="Folhas vendidas" valor={i.folhasVendidas} />
      <Indicador rotulo="Talões com prestação" valor={i.taloesEntregues}>
        {formatarQuantidade(i.taloesFinalizados)} finalizados
      </Indicador>
      <Indicador rotulo="No estoque" valor={i.taloesDisponiveis}>
        talões disponíveis
      </Indicador>
    </dl>
  )
}

function Indicador({ rotulo, valor, children }: { rotulo: string; valor: number; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 px-5 py-4 lg:px-6">
      <dt className="text-rotulo font-medium text-suave">{rotulo}</dt>
      <dd className="flex flex-col gap-0.5">
        <Numero valor={valor} />
        {children && <span className="text-rotulo text-suave numeros">{children}</span>}
      </dd>
    </div>
  )
}

/** Tendência: a arrecadação dos últimos 12 meses. */
function Tendencia({ painel }: { painel: Painel }) {
  return (
    <div className="px-5 pt-5 pb-4 lg:px-6">
      <h3 className="mb-3 text-sm font-semibold text-texto-forte">Arrecadação nos últimos 12 meses</h3>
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
    <span className="text-[1.625rem] leading-tight font-semibold tracking-[-0.01em] text-texto-forte numeros">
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

const ICONE_SITUACAO = { COM_AGENTE: BookOpen, DISPONIVEL: Package, FINALIZADO: BookCheck, INATIVO: CircleSlash }
const TOM_SITUACAO = { COM_AGENTE: 'atencao', DISPONIVEL: 'neutro', FINALIZADO: 'sucesso', INATIVO: 'perigo' } as const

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

function UltimasPrestacoes({ painel }: { painel: Painel }) {
  return (
    <div className="min-w-0 px-5 pt-5 pb-3 lg:px-6">
      <div className="mb-1 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-texto-forte">Últimas prestações de contas</h3>
        <Link to="/contribuicoes" className="inline-flex items-center gap-1 text-sm font-medium text-acao hover:underline">
          Ver todas <ChevronRight className="size-4" aria-hidden />
        </Link>
      </div>
      {painel.ultimasPrestacoes.length === 0 ? (
        <p className="py-6 text-corpo text-suave">Nenhuma prestação de contas registrada ainda.</p>
      ) : (
        <ul className="divide-y divide-borda">
          {painel.ultimasPrestacoes.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 py-3">
              <span className="min-w-0">
                <span className="block truncate font-medium text-texto-forte">{p.agente.nome}</span>
                <span className="block text-sm text-suave numeros">
                  {formatarData(p.dataPrestacao)} · talão nº {p.talao.numero} · {p.quantidadeFolhas} folhas
                </span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1">
                <Dinheiro valor={p.valorTotal} tamanho="pequeno" className={cn(p.estornada && 'line-through text-suave')} />
                <SeloPrestacao prestacao={p} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
