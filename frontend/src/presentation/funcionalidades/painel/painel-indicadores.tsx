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
import { Cartao, TituloCartao } from '@/presentation/componentes/ui/cartao'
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
    <section aria-labelledby="titulo-indicadores" className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 id="titulo-indicadores" className="font-titulo text-lg font-semibold text-texto-forte">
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
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Selecao
            aria-label="Área"
            value={v.areaId ?? ''}
            onChange={(e) => filtrosUrl.aplicar({ ...v, areaId: e.target.value })}
            className="sm:w-48"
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
      <AtalhosLista
        rotulo="Período do painel"
        atalhos={ATALHOS}
        valor={atalho === '' ? 'mes' : (atalho ?? 'avulso')}
        aoEscolher={(valor) => filtrosUrl.aplicar({ ...v, ...periodoDoAtalho(valor as AtalhoPeriodo) })}
        className="mb-0"
      />

      {consulta.isError ? (
        <AvisoErro erro={consulta.error} aoTentarDeNovo={() => void consulta.refetch()} tentando={consulta.isFetching} />
      ) : !painel ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-busy>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-gelo" />
          ))}
        </div>
      ) : (
        <div className={cn('flex flex-col gap-4 transition-opacity', consulta.isFetching && 'opacity-60')}>
          <Indicadores painel={painel} />
          <div className="grid gap-4 xl:grid-cols-3">
            <Cartao className="xl:col-span-2">
              <TituloCartao className="mb-4">Arrecadação nos últimos 12 meses</TituloCartao>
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
            </Cartao>
            <Cartao>
              <TituloCartao className="mb-4">Situação dos talões</TituloCartao>
              <SituacaoTaloes painel={painel} />
            </Cartao>
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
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
          <UltimasPrestacoes painel={painel} />
        </div>
      )}
    </section>
  )
}

function Indicadores({ painel }: { painel: Painel }) {
  const i = painel.indicadores
  return (
    <>
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Bloco rotulo="Arrecadado no período" destaque>
          <Dinheiro valor={i.arrecadado} tamanho="grande" className="text-inherit" />
          <span className="text-sm text-ceu numeros">{formatarQuantidade(i.quantidadePrestacoes)} prestações</span>
        </Bloco>
        <Bloco rotulo="Folhas vendidas">
          <Numero valor={i.folhasVendidas} />
        </Bloco>
        <Bloco rotulo="Talões com prestação">
          <Numero valor={i.taloesEntregues} />
          <span className="text-sm text-suave numeros">{formatarQuantidade(i.taloesFinalizados)} finalizados</span>
        </Bloco>
        <Bloco rotulo="Talões distribuídos">
          <Numero valor={i.taloesDistribuidos} />
          <span className="text-sm text-suave">entregues a agentes no período</span>
        </Bloco>
      </dl>
      <dl className="grid grid-cols-2 gap-3 rounded-xl border border-borda/80 bg-superficie p-4 shadow-cartao sm:grid-cols-3 xl:grid-cols-6">
        <Miudo rotulo="Recebido hoje" texto={formatarMoeda(i.arrecadadoHoje)} />
        <Miudo rotulo="Recebido no mês" texto={formatarMoeda(i.arrecadadoMes)} />
        <Miudo rotulo="Talões com agentes" texto={formatarQuantidade(i.taloesComAgente)} />
        <Miudo rotulo="Talões no estoque" texto={formatarQuantidade(i.taloesDisponiveis)} />
        <Miudo rotulo="Agentes ativos" texto={formatarQuantidade(i.agentesAtivos)} />
        <Miudo rotulo="Agentes inativos" texto={formatarQuantidade(i.agentesInativos)} />
      </dl>
    </>
  )
}

function Bloco({ rotulo, destaque, children }: { rotulo: string; destaque?: boolean; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        'flex flex-col gap-1.5 rounded-xl border p-5 shadow-cartao',
        destaque ? 'tema-escuro border-transparent bg-marinho text-white' : 'border-borda/80 bg-superficie',
      )}
    >
      <dt className={cn('text-sm', destaque ? 'text-prata' : 'text-suave')}>{rotulo}</dt>
      <dd className="flex flex-col gap-1">{children}</dd>
    </div>
  )
}

function Numero({ valor }: { valor: number }) {
  return <span className="text-2xl leading-none font-semibold text-texto-forte numeros">{formatarQuantidade(valor)}</span>
}

function Miudo({ rotulo, texto }: { rotulo: string; texto: string }) {
  return (
    <div className="min-w-0">
      <dt className="truncate text-xs text-suave">{rotulo}</dt>
      <dd className="font-semibold text-texto-forte numeros">{texto}</dd>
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
      <p className="text-sm text-suave">
        <span className="text-2xl font-semibold text-texto-forte numeros">{formatarQuantidade(total)}</span> talões
        cadastrados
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
    <Cartao>
      <TituloCartao className="mb-4">{titulo}</TituloCartao>
      {itens.length === 0 ? (
        <p className="text-corpo text-suave">{vazio}</p>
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
    </Cartao>
  )
}

function UltimasPrestacoes({ painel }: { painel: Painel }) {
  return (
    <Cartao>
      <div className="mb-3 flex items-center justify-between gap-2">
        <TituloCartao>Últimas prestações de contas</TituloCartao>
        <Link to="/contribuicoes" className="inline-flex items-center gap-1 text-sm font-medium text-acao hover:underline">
          Ver todas <ChevronRight className="size-4" aria-hidden />
        </Link>
      </div>
      {painel.ultimasPrestacoes.length === 0 ? (
        <p className="text-corpo text-suave">Nenhuma prestação de contas registrada ainda.</p>
      ) : (
        <ul className="divide-y divide-borda">
          {painel.ultimasPrestacoes.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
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
    </Cartao>
  )
}
